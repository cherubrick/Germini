import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Timer, RotateCcw, CheckCircle2, Trophy, ChevronLeft, ChevronRight, Keyboard as KeyboardIcon, HelpCircle, GraduationCap, Play, ArrowRight } from 'lucide-react';
import { generateDailyPuzzle, Puzzle, Clue, GermanLevel } from './services/puzzleService';

type Direction = 'across' | 'down';

const LEVELS: GermanLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [currentLevel, setCurrentLevel] = useState<GermanLevel>('A1');
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [userGrid, setUserGrid] = useState<string[][]>([]);
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [direction, setDirection] = useState<Direction>('across');
  const [timer, setTimer] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const loadPuzzle = async (level: GermanLevel) => {
    try {
      setLoading(true);
      setError(null);
      setIsComplete(false);
      setTimer(0);
      const p = await generateDailyPuzzle(level);
      setPuzzle(p);
      setUserGrid(p.grid.map(row => row.map(cell => cell === null ? '#' : '')));
      
      // Find first non-black cell
      let found = false;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          if (p.grid[r][c] !== null) {
            setSelectedCell({ r, c });
            found = true;
            break;
          }
        }
        if (found) break;
      }
      setShowWelcome(false);
    } catch (err) {
      console.error(err);
      setError("Failed to load puzzle. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const startLevel = (level: GermanLevel) => {
    setCurrentLevel(level);
    loadPuzzle(level);
  };

  const nextLevel = () => {
    const currentIndex = LEVELS.indexOf(currentLevel);
    if (currentIndex < LEVELS.length - 1) {
      const next = LEVELS[currentIndex + 1];
      setCurrentLevel(next);
      loadPuzzle(next);
    } else {
      setShowWelcome(true);
    }
  };

  // Timer logic
  useEffect(() => {
    if (!isPaused && !isComplete && !loading && !showWelcome) {
      timerRef.current = setInterval(() => {
        setTimer(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, isComplete, loading, showWelcome]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getCellNumber = (r: number, c: number) => {
    if (!puzzle) return null;
    const across = puzzle.clues.across.find(clue => clue.row === r && clue.col === c);
    const down = puzzle.clues.down.find(clue => clue.row === r && clue.col === c);
    return across?.number || down?.number || null;
  };

  const isCellInCurrentClue = (r: number, c: number) => {
    const currentClue = getActiveClue();
    if (!currentClue) return false;
    
    if (direction === 'across') {
      return r === currentClue.row && c >= currentClue.col && c < currentClue.col + currentClue.length;
    } else {
      return c === currentClue.col && r >= currentClue.row && r < currentClue.row + currentClue.length;
    }
  };

  const getActiveClue = (): Clue | undefined => {
    if (!puzzle) return undefined;
    return puzzle.clues[direction].find(clue => {
      if (direction === 'across') {
        return selectedCell.r === clue.row && selectedCell.c >= clue.col && selectedCell.c < clue.col + clue.length;
      } else {
        return selectedCell.c === clue.col && selectedCell.r >= clue.row && selectedCell.r < clue.row + clue.length;
      }
    });
  };

  const handleCellClick = (r: number, c: number) => {
    if (puzzle?.grid[r][c] === null) return;
    if (selectedCell.r === r && selectedCell.c === c) {
      setDirection(prev => prev === 'across' ? 'down' : 'across');
    } else {
      setSelectedCell({ r, c });
    }
  };

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (isComplete || isPaused || loading || showWelcome) return;

    if (e.key === 'Backspace') {
      const newGrid = [...userGrid];
      newGrid[selectedCell.r][selectedCell.c] = '';
      setUserGrid(newGrid);
      moveFocus(-1);
    } else if (e.key === 'ArrowRight') {
      moveSelection(0, 1);
    } else if (e.key === 'ArrowLeft') {
      moveSelection(0, -1);
    } else if (e.key === 'ArrowUp') {
      moveSelection(-1, 0);
    } else if (e.key === 'ArrowDown') {
      moveSelection(1, 0);
    } else if (e.key === ' ') {
      setDirection(prev => prev === 'across' ? 'down' : 'across');
    } else if (/^[a-zA-ZäöüÄÖÜß]$/.test(e.key)) {
      const newGrid = [...userGrid];
      newGrid[selectedCell.r][selectedCell.c] = e.key.toUpperCase();
      setUserGrid(newGrid);
      moveFocus(1);
      checkCompletion(newGrid);
    }
  }, [selectedCell, direction, userGrid, isComplete, isPaused, puzzle, loading, showWelcome]);

  const moveSelection = (dr: number, dc: number) => {
    let nr = selectedCell.r + dr;
    let nc = selectedCell.c + dc;
    
    while (nr >= 0 && nr < 5 && nc >= 0 && nc < 5) {
      if (puzzle?.grid[nr][nc] !== null) {
        setSelectedCell({ r: nr, c: nc });
        return;
      }
      nr += dr;
      nc += dc;
    }
  };

  const moveFocus = (delta: number) => {
    const currentClue = getActiveClue();
    if (!currentClue) return;

    let nr = selectedCell.r;
    let nc = selectedCell.c;

    if (direction === 'across') {
      nc += delta;
      if (nc < currentClue.col || nc >= currentClue.col + currentClue.length) return;
    } else {
      nr += delta;
      if (nr < currentClue.row || nr >= currentClue.row + currentClue.length) return;
    }

    setSelectedCell({ r: nr, c: nc });
  };

  const checkCompletion = (grid: string[][]) => {
    if (!puzzle) return;
    const isAllFilled = grid.every((row, r) => 
      row.every((cell, c) => puzzle.grid[r][c] === null || cell !== '')
    );

    if (isAllFilled) {
      const isCorrect = grid.every((row, r) => 
        row.every((cell, c) => puzzle.grid[r][c] === null || cell === puzzle.grid[r][c])
      );
      if (isCorrect) {
        setIsComplete(true);
      }
    }
  };

  const resetPuzzle = () => {
    if (!puzzle) return;
    setUserGrid(puzzle.grid.map(row => row.map(cell => cell === null ? '#' : '')));
    setTimer(0);
    setIsComplete(false);
  };

  const revealLetter = () => {
    if (!puzzle || isComplete || isPaused) return;
    const correctLetter = puzzle.grid[selectedCell.r][selectedCell.c];
    if (correctLetter !== null) {
      const newGrid = [...userGrid];
      newGrid[selectedCell.r][selectedCell.c] = correctLetter;
      setUserGrid(newGrid);
      checkCompletion(newGrid);
    }
  };

  const revealWord = () => {
    if (!puzzle || isComplete || isPaused) return;
    const currentClue = getActiveClue();
    if (!currentClue) return;

    const newGrid = [...userGrid];
    for (let i = 0; i < currentClue.length; i++) {
      const r = direction === 'across' ? currentClue.row : currentClue.row + i;
      const c = direction === 'across' ? currentClue.col + i : currentClue.col;
      const correctLetter = puzzle.grid[r][c];
      if (correctLetter !== null) {
        newGrid[r][c] = correctLetter;
      }
    }
    setUserGrid(newGrid);
    checkCompletion(newGrid);
  };

  if (showWelcome) {
    return (
      <div className="min-h-screen bg-[#f8f8f8] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl p-8 max-w-2xl w-full shadow-2xl border border-zinc-100"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-black p-3 rounded-2xl">
              <GraduationCap className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight">The German Mini</h1>
              <p className="text-zinc-500 font-medium">Daily language crossword</p>
            </div>
          </div>

          <p className="text-zinc-600 mb-8 leading-relaxed">
            Master German vocabulary one puzzle at a time. Translate English clues into German to fill the grid. Choose your level to begin:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
            {LEVELS.map((level) => (
              <button
                key={level}
                onClick={() => startLevel(level)}
                className="group relative flex items-center justify-between p-5 rounded-2xl border-2 border-zinc-100 hover:border-black hover:bg-zinc-50 transition-all text-left"
              >
                <div>
                  <span className="block text-2xl font-black mb-1">{level}</span>
                  <span className="text-xs font-bold uppercase tracking-widest text-zinc-400 group-hover:text-black transition-colors">
                    {level === 'A1' ? 'Beginner' : level === 'A2' ? 'Elementary' : level === 'B1' ? 'Intermediate' : level === 'B2' ? 'Upper Int.' : 'Advanced'}
                  </span>
                </div>
                <div className="bg-zinc-100 p-2 rounded-full group-hover:bg-black group-hover:text-white transition-all">
                  <Play className="w-5 h-5 fill-current" />
                </div>
              </button>
            ))}
          </div>

          <div className="text-center text-xs text-zinc-400 font-medium">
            Puzzles are AI-generated daily for your specific level.
          </div>
        </motion.div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-white">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-black border-t-transparent rounded-full mb-4"
        />
        <p className="text-zinc-500 font-medium">Generating your {currentLevel} Mini...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-white p-6 text-center">
        <HelpCircle className="w-16 h-16 text-red-500 mb-4" />
        <h1 className="text-2xl font-bold mb-2">Oops!</h1>
        <p className="text-zinc-600 mb-6">{error}</p>
        <div className="flex gap-4">
          <button onClick={() => loadPuzzle(currentLevel)} className="nyt-button nyt-button-primary">
            Try Again
          </button>
          <button onClick={() => setShowWelcome(true)} className="nyt-button nyt-button-secondary">
            Back to Levels
          </button>
        </div>
      </div>
    );
  }

  const activeClue = getActiveClue();
  const isLastLevel = currentLevel === 'C1';

  return (
    <div className="max-w-4xl mx-auto min-h-screen flex flex-col bg-white outline-none" onKeyDown={handleKeyDown} tabIndex={0}>
      {/* Header */}
      <header className="border-b border-zinc-200 px-4 py-3 flex items-center justify-between sticky top-0 bg-white z-10">
        <div className="flex items-center gap-4">
          <button onClick={() => setShowWelcome(true)} className="p-2 hover:bg-zinc-100 rounded-full transition-colors mr-1">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="flex flex-col">
            <h1 className="text-xl font-extrabold tracking-tight">The German Mini</h1>
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">{currentLevel} Level</span>
          </div>
          <div className="flex items-center gap-1 text-zinc-500 font-mono text-sm bg-zinc-100 px-2 py-1 rounded">
            <Timer className="w-4 h-4" />
            <span>{formatTime(timer)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 mr-2 border-r border-zinc-200 pr-4">
            <button onClick={revealLetter} className="text-xs font-bold text-zinc-500 hover:text-black transition-colors">Reveal Letter</button>
            <button onClick={revealWord} className="text-xs font-bold text-zinc-500 hover:text-black transition-colors">Reveal Word</button>
          </div>
          <button onClick={resetPuzzle} className="p-2 hover:bg-zinc-100 rounded-full transition-colors" title="Reset">
            <RotateCcw className="w-5 h-5" />
          </button>
          <button onClick={() => setIsPaused(!isPaused)} className="nyt-button nyt-button-secondary">
            {isPaused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col md:flex-row p-4 gap-8">
        {/* Grid Section */}
        <div className="flex-1 flex flex-col items-center">
          {/* Active Clue Banner (Mobile) */}
          <div className="w-full md:hidden bg-[#f2f9ff] border-y border-zinc-200 p-3 mb-4 flex items-center justify-between min-h-[60px]">
            <button onClick={() => {/* prev clue */}} className="p-1"><ChevronLeft /></button>
            <div className="text-center flex-1 px-2">
              <span className="font-bold text-[10px] uppercase text-[#4d90fe]">{activeClue?.number} {direction}</span>
              <p className="font-medium text-sm line-clamp-2">{activeClue?.clue}</p>
            </div>
            <button onClick={() => {/* next clue */}} className="p-1"><ChevronRight /></button>
          </div>

          <div className="crossword-grid w-full max-w-[400px] shadow-xl">
            {userGrid.map((row, r) => (
              row.map((cell, c) => {
                const isBlack = puzzle?.grid[r][c] === null;
                const isSelected = selectedCell.r === r && selectedCell.c === c;
                const isHighlighted = isCellInCurrentClue(r, c);
                const number = getCellNumber(r, c);

                return (
                  <div
                    key={`${r}-${c}`}
                    onClick={() => handleCellClick(r, c)}
                    className={`cell ${isBlack ? 'cell-black' : ''} ${isSelected ? 'cell-selected' : isHighlighted ? 'cell-highlighted' : ''}`}
                  >
                    {!isBlack && (
                      <>
                        {number && <span className="cell-number">{number}</span>}
                        <span className="cell-input">{cell}</span>
                      </>
                    )}
                  </div>
                );
              })
            ))}
          </div>
        </div>

        {/* Clues Section */}
        <div className="w-full md:w-80 flex flex-col gap-6">
          <div>
            <h2 className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-3 border-b border-zinc-100 pb-1">Across</h2>
            <div className="flex flex-col">
              {puzzle?.clues.across.map(clue => (
                <div
                  key={`across-${clue.number}`}
                  onClick={() => {
                    setSelectedCell({ r: clue.row, c: clue.col });
                    setDirection('across');
                  }}
                  className={`py-2 px-3 cursor-pointer text-sm transition-colors border-l-4 border-transparent ${direction === 'across' && activeClue?.number === clue.number ? 'clue-item-active' : 'hover:bg-zinc-50'}`}
                >
                  <span className="font-bold mr-2">{clue.number}</span>
                  <span>{clue.clue}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-3 border-b border-zinc-100 pb-1">Down</h2>
            <div className="flex flex-col">
              {puzzle?.clues.down.map(clue => (
                <div
                  key={`down-${clue.number}`}
                  onClick={() => {
                    setSelectedCell({ r: clue.row, c: clue.col });
                    setDirection('down');
                  }}
                  className={`py-2 px-3 cursor-pointer text-sm transition-colors border-l-4 border-transparent ${direction === 'down' && activeClue?.number === clue.number ? 'clue-item-active' : 'hover:bg-zinc-50'}`}
                >
                  <span className="font-bold mr-2">{clue.number}</span>
                  <span>{clue.clue}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Virtual Keyboard (Simplified for demo) */}
      <div className="md:hidden p-2 bg-zinc-100 border-t border-zinc-200">
        <div className="flex justify-center gap-1 mb-1">
          {['Q','W','E','R','T','Z','U','I','O','P','Ü'].map(k => (
            <button 
              key={k} 
              onClick={() => handleKeyDown({ key: k, preventDefault: () => {} } as any)}
              className="bg-white p-2 rounded shadow text-sm font-bold flex-1 active:bg-zinc-200"
            >
              {k}
            </button>
          ))}
        </div>
        <div className="flex justify-center gap-1">
          {['A','S','D','F','G','H','J','K','L','Ö','Ä'].map(k => (
            <button 
              key={k} 
              onClick={() => handleKeyDown({ key: k, preventDefault: () => {} } as any)}
              className="bg-white p-2 rounded shadow text-sm font-bold flex-1 active:bg-zinc-200"
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      {/* Success Modal */}
      <AnimatePresence>
        {isComplete && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl"
            >
              <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trophy className="w-10 h-10 text-emerald-600" />
              </div>
              <h2 className="text-3xl font-black mb-2">Ausgezeichnet!</h2>
              <p className="text-zinc-600 mb-6">You solved the {currentLevel} Mini in <span className="font-bold text-black">{formatTime(timer)}</span>!</p>
              <div className="space-y-3">
                {!isLastLevel && (
                  <button 
                    onClick={nextLevel} 
                    className="w-full nyt-button nyt-button-primary py-4 flex items-center justify-center gap-2"
                  >
                    Next Level: {LEVELS[LEVELS.indexOf(currentLevel) + 1]} <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button 
                  onClick={() => setShowWelcome(true)} 
                  className="w-full nyt-button nyt-button-secondary py-3"
                >
                  Back to Menu
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pause Overlay */}
      <AnimatePresence>
        {isPaused && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-white z-40 flex flex-col items-center justify-center"
          >
            <h2 className="text-4xl font-black mb-8">Game Paused</h2>
            <button 
              onClick={() => setIsPaused(false)}
              className="nyt-button nyt-button-primary px-12 py-4 text-lg"
            >
              Resume
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
