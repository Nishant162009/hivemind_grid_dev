import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

// Pathfinding algorithm to check if a valid path exists from left edge to right edge
function checkWinCondition(grid: number[]): boolean {
  const size = 16;
  const visited = new Set<number>();
  const queue: number[] = [];

  // Initialize queue with all active tiles in the first column (Left Edge)
  for (let r = 0; r < size; r++) {
    const idx = r * size;
    if (grid[idx] === 1) {
      queue.push(idx);
      visited.add(idx);
    }
  }

  // Breadth-First Search (BFS) matching neighbors
  while (queue.length > 0) {
    const current = queue.shift()!;
    const r = Math.floor(current / size);
    const c = current % size;

    // Condition met: reached the last column (Right Edge!)
    if (c === size - 1) return true;

    // Check all 4 adjacent directional paths
    const directions = [
      { dr: -1, dc: 0 }, // Up
      { dr: 1, dc: 0 },  // Down
      { dr: 0, dc: -1 }, // Left
      { dr: 0, dc: 1 }   // Right
    ];

    for (const { dr, dc } of directions) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        const neighborIdx = nr * size + nc;
        if (grid[neighborIdx] === 1 && !visited.has(neighborIdx)) {
          visited.add(neighborIdx);
          queue.push(neighborIdx);
        }
      }
    }
  }
  return false;
}

function Game() {
  const [view, setView] = useState<'splash' | 'grid'>('splash');
  const [grid, setGrid] = useState<number[]>(() => {
    const saved = localStorage.getItem('hivemind_grid_state');
    return saved ? JSON.parse(saved) : Array(256).fill(0);
  });
  const [hasPlayed, setHasPlayed] = useState<boolean>(() => {
    return localStorage.getItem('hivemind_user_played') === 'true';
  });
  const [loading, setLoading] = useState<boolean>(true);

  const fetchGridStatus = () => {
    fetch('/api/init')
      .then((res) => {
        if (!res.ok) throw new Error("Server initialization booting...");
        return res.json();
      })
      .then((data) => {
        if (data.grid) {
          const serverActiveCount = data.grid.filter((v: number) => v === 1).length;
          // If server returns an empty fallback but we already have local progress, skip it
          if (serverActiveCount === 0 && hasPlayed) {
            setLoading(false);
            return;
          }
          setGrid(data.grid);
          localStorage.setItem('hivemind_grid_state', JSON.stringify(data.grid));
        }
        if (data.hasPlayed !== undefined) {
          setHasPlayed(data.hasPlayed);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.warn("Using persistent local data fallback:", err.message);
        
        // FOOLPROOF FALLBACK: Load directly from localStorage if server fails or timeouts
        const savedGrid = localStorage.getItem('hivemind_grid_state');
        if (savedGrid) {
          setGrid(JSON.parse(savedGrid));
        }
        
        // Force drop the loading screen so the player can always play
        setLoading(false);
      });
  };

  useEffect(() => {
    // 1. Initial load from server
    fetchGridStatus();

    // 2. ONLY start the background updates if the user hasn't played yet
    if (!hasPlayed) {
      const syncInterval = setInterval(fetchGridStatus, 5000);
      
      // Clean up timer if component unmounts
      return () => clearInterval(syncInterval);
    }
  }, [hasPlayed]); // Re-runs this block when hasPlayed status changes

  const handleTileClick = async (index: number) => {
    if (hasPlayed) {
      alert("You already made your move today!");
      return;
    }

    const localGrid = [...grid];
    localGrid[index] = localGrid[index] === 0 ? 1 : 0;
    
    setGrid(localGrid);
    setHasPlayed(true);
    
    localStorage.setItem('hivemind_grid_state', JSON.stringify(localGrid));
    localStorage.setItem('hivemind_user_played', 'true');

    try {
      await fetch('/api/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ index }),
      });
    } catch {
      console.log("Background synchronization delayed.");
    }
  };

  const activeCount = grid.filter(v => v === 1).length;
  const isGameWon = checkWinCondition(grid);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontFamily: 'sans-serif', backgroundColor: '#1a1a1b', color: '#fff' }}>
        <strong>Loading Canvas Parameters...</strong>
      </div>
    );
  }

  // SCREEN 1: SPLASH LANDING VIEW
  if (view === 'splash') {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        height: '100vh', fontFamily: 'sans-serif', backgroundColor: '#1a1a1b', color: '#fff', padding: '20px', textAlign: 'center', boxSizing: 'border-box'
      }}>
        <div style={{ fontSize: '50px', marginBottom: '10px' }}>🤖</div>
        <h1 style={{ fontSize: '28px', margin: '0 0 10px 0', color: '#ff4500', fontWeight: 'bold' }}>The Hivemind Grid</h1>
        <p style={{ maxWidth: '360px', color: '#ccc', fontSize: '14px', lineHeight: '1.6', margin: '0 0 25px 0' }}>
          Welcome to the collective canvas. Every Redditor gets exactly <strong>one click per day</strong>. Work together to bridge a path from the left wall to the right wall!
        </p>

        <div style={{ display: 'flex', gap: '15px', marginBottom: '35px' }}>
          <div style={{ backgroundColor: '#272729', padding: '12px 20px', borderRadius: '8px', border: '1px solid #343536', minWidth: '110px' }}>
            <div style={{ fontSize: '11px', color: '#818384', textTransform: 'uppercase' }}>Active Tiles</div>
            <div style={{ fontSize: '20px', fontWeight: 'bold', margin: '3px 0', color: '#ff4500' }}>{activeCount}</div>
          </div>
          <div style={{ backgroundColor: '#272729', padding: '12px 20px', borderRadius: '8px', border: '1px solid #343536', minWidth: '110px' }}>
            <div style={{ fontSize: '11px', color: '#818384', textTransform: 'uppercase' }}>Subreddit Goal</div>
            <div style={{ fontSize: '15px', fontWeight: 'bold', margin: '6px 0', color: isGameWon ? '#4caf50' : '#ffb300' }}>
              {isGameWon ? '🎉 Connected' : '⚡ Building'}
            </div>
          </div>
        </div>

        <button 
          onClick={() => setView('grid')}
          style={{
            backgroundColor: '#ff4500', color: '#fff', border: 'none', padding: '14px 45px',
            fontSize: '16px', fontWeight: 'bold', borderRadius: '25px', cursor: 'pointer', boxShadow: '0 4px 10px rgba(255,69,0,0.3)'
          }}
        >
          Enter the Canvas
        </button>
      </div>
    );
  }

  // SCREEN 2: ACTIVE GAME INTERFACE
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      height: '100vh', fontFamily: 'sans-serif', backgroundColor: '#f0f2f5', padding: '15px', boxSizing: 'border-box'
    }}>
      {/* Upper Control Bar */}
      <div style={{ display: 'flex', width: '100%', maxWidth: '380px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <button 
          onClick={() => setView('splash')}
          style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#555', fontSize: '14px', fontWeight: 'bold' }}
        >
          ← Main Menu
        </button>
        <div style={{ fontSize: '13px', color: '#666', backgroundColor: '#e4e6eb', padding: '4px 10px', borderRadius: '12px' }}>
          ⚡ <strong>{activeCount}</strong> blocks active
        </div>
      </div>

      {/* Goal Objective Status Notice banner */}
      <div style={{
        width: '100%', maxWidth: '380px', textAlign: 'center', padding: '10px', marginBottom: '12px', borderRadius: '8px',
        backgroundColor: isGameWon ? '#e8f5e9' : '#fff3e0', color: isGameWon ? '#2e7d32' : '#e65100',
        border: `1px solid ${isGameWon ? '#a5d6a7' : '#ffcc80'}`, fontSize: '13px', fontWeight: '500'
      }}>
        {isGameWon 
          ? '🎉 Objective Complete! Left and Right borders are fully linked!' 
          : '🚀 Objective: Link an unbroken line of orange tiles from Left to Right!'}
      </div>

      {/* Main Gameplay Board Matrix */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(16, 1fr)', gridTemplateRows: 'repeat(16, 1fr)',
        width: 'min(90vw, 380px)', height: 'min(90vw, 380px)', border: '3px solid #1a1a1b', backgroundColor: '#fff', boxShadow: '0 6px 16px rgba(0,0,0,0.12)'
      }}>
        {grid.map((value, index) => (
          <button
            key={index}
            onClick={() => handleTileClick(index)}
            style={{
              border: '1px solid #e2e8f0',
              backgroundColor: value === 1 ? '#FF4500' : '#FFFFFF',
              cursor: hasPlayed ? 'not-allowed' : 'pointer', padding: 0, outline: 'none'
            }}
          />
        ))}
      </div>

      {/* Bottom Lock Status Pill Badge */}
      <div style={{
        marginTop: '15px', display: 'flex', alignItems: 'center', padding: '8px 20px', 
        borderRadius: '20px', backgroundColor: hasPlayed ? '#ffebee' : '#e8f5e9', color: hasPlayed ? '#c62828' : '#2e7d32', fontWeight: 'bold', fontSize: '13px', boxShadow: '0 2px 6px rgba(0,0,0,0.05)'
      }}>
        <span style={{ marginRight: '6px', fontSize: '16px' }}>{hasPlayed ? "🔴" : "🟢"}</span>
        {hasPlayed ? "Turn locked until tomorrow" : "Your daily action token is ready"}
      </div>
    </div>
  );
}

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <Game />
    </React.StrictMode>
  );
}