"use client";

import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Socket } from 'socket.io-client';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface RankingEntry {
  rank: number;
  name: string;
  score: number;
}

interface GameState {
  userName: string;
  difficulty: Difficulty;
  score: number;
  timeRemaining: number;
  currentRankings: RankingEntry[];
  isGameStarted: boolean;
  isGameEnded: boolean;
  socket: Socket | null;
}

interface GameContextType {
  gameState: GameState;
  setUserName: (name: string) => void;
  setDifficulty: (difficulty: Difficulty) => void;
  setScore: (score: number) => void;
  setTimeRemaining: (time: number) => void;
  setCurrentRankings: (rankings: RankingEntry[]) => void;
  setIsGameStarted: (started: boolean) => void;
  setIsGameEnded: (ended: boolean) => void;
  setSocket: (socket: Socket | null) => void;
  resetGame: () => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

interface GameProviderProps {
  children: ReactNode;
}

export const GameProvider: React.FC<GameProviderProps> = ({ children }) => {
  const [userName, setUserName] = useState<string>('');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [score, setScore] = useState<number>(0);
  const [timeRemaining, setTimeRemaining] = useState<number>(60);
  const [currentRankings, setCurrentRankings] = useState<RankingEntry[]>([]);
  const [isGameStarted, setIsGameStarted] = useState<boolean>(false);
  const [isGameEnded, setIsGameEnded] = useState<boolean>(false);
  const [socket, setSocket] = useState<Socket | null>(null);

  const resetGame = () => {
    setScore(0);
    setTimeRemaining(60);
    setIsGameStarted(false);
    setIsGameEnded(false);
    setCurrentRankings([]);
  };

  const gameState: GameState = {
    userName,
    difficulty,
    score,
    timeRemaining,
    currentRankings,
    isGameStarted,
    isGameEnded,
    socket,
  };

  const value: GameContextType = {
    gameState,
    setUserName,
    setDifficulty,
    setScore,
    setTimeRemaining,
    setCurrentRankings,
    setIsGameStarted,
    setIsGameEnded,
    setSocket,
    resetGame,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
