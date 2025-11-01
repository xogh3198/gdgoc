'use client';

import { useGame, RankingEntry, Difficulty } from '../context/GameContext';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

interface Creature {
  id: number;
  type: 'mosquito' | 'malaria' | 'bee';
  x: number;
  y: number;
  size: number;
  speed: number;
  directionX: number;
  directionY: number;
}

const GAME_DURATION = 60; // seconds
const MAX_CREATURES = 5; // 화면에 나타날 최대 생물체 수
const BASE_SPEED = 2; // 기본 이동 속도

const DIFFICULTY_SETTINGS = {
  easy: { speedMultiplier: 1, spawnInterval: 1000, hitScore: { mosquito: 1, malaria: 3, bee: -5 } },
  medium: { speedMultiplier: 1.5, spawnInterval: 700, hitScore: { mosquito: 1, malaria: 3, bee: -5 } },
  hard: { speedMultiplier: 2, spawnInterval: 400, hitScore: { mosquito: 1, malaria: 3, bee: -5 } },
};

const Creature = ({ type, x, y, size }: { type: string, x: number, y: number, size: number }) => {
  let imageUrl = '';
  switch (type) {
    case 'mosquito':
      imageUrl = '/images/mosquito.png';
      break;
    case 'malaria':
      imageUrl = '/images/malaria_mosquito.png';
      break;
    case 'bee':
      imageUrl = '/images/bee.png';
      break;
    default:
      imageUrl = '/images/mosquito.png';
  }

  return (
    <img
      src={imageUrl}
      alt={type}
      className="absolute cursor-pointer"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        width: `${size}px`,
        height: `${size}px`,
      }}
    />
  );
};

export default function GamePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { gameState, setScore, setTimeRemaining, setIsGameEnded, setCurrentRankings, setSocket, resetGame, setIsGameStarted } = useGame();
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number>();
  const lastSpawnTimeRef = useRef(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5002';
  const wsUrl = process.env.NEXT_PUBLIC_WEBSOCKET_URL || 'ws://localhost:5002/rankings';
  const [creatures, setCreatures] = useState<Creature[]>([]);

  const difficulty = (searchParams.get('difficulty') as Difficulty) || gameState.difficulty;
  const userName = searchParams.get('name') || gameState.userName;

  const settings = DIFFICULTY_SETTINGS[difficulty] || DIFFICULTY_SETTINGS.medium;

  const fetchRankings = useCallback(async () => {
    try {
      const response = await fetch(`${backendUrl}/api/rankings?difficulty=${difficulty}`);
      const data = await response.json();
      if (data.success) {
        setCurrentRankings(data.rankings);
      }
    } catch (error) {
      console.error('Failed to fetch rankings:', error);
    }
  }, [backendUrl, difficulty, setCurrentRankings]);

  useEffect(() => {
    if (!userName) {
      router.push('/'); // 유저 이름 없으면 홈으로 리다이렉트
      return;
    }
    fetchRankings();

    const newSocket = io(wsUrl);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('Connected to WebSocket');
      newSocket.emit('subscribeToRanking', { difficulty });
    });

    newSocket.on('rankingUpdate', (data: { difficulty: Difficulty; rankings: RankingEntry[] }) => {
      if (data.difficulty === difficulty) {
        setCurrentRankings(data.rankings);
      }
    });

    newSocket.on('disconnect', () => {
      console.log('Disconnected from WebSocket');
    });

    newSocket.on('error', (error: any) => {
      console.error('WebSocket error:', error);
    });

    return () => {
      newSocket.disconnect();
      setSocket(null);
    };
  }, [userName, difficulty, wsUrl, setSocket, setCurrentRankings, router, fetchRankings]);

  const spawnCreature = useCallback(() => {
    if (!gameAreaRef.current) return;

    const gameArea = gameAreaRef.current;
    const areaWidth = gameArea.clientWidth;
    const areaHeight = gameArea.clientHeight;

    const type = Math.random();
    let creatureType: Creature['type'];

    if (type < 0.7) {
      creatureType = 'mosquito';
    } else if (type < 0.9) {
      creatureType = 'malaria';
    } else {
      creatureType = 'bee';
    }

    const size = 50; // 고정된 크기
    const x = Math.random() * (areaWidth - size);
    const y = Math.random() * (areaHeight - size);

    const speed = BASE_SPEED * settings.speedMultiplier;
    const directionX = Math.random() < 0.5 ? 1 : -1;
    const directionY = Math.random() < 0.5 ? 1 : -1;

    setCreatures((prevCreatures) => {
      const newCreature: Creature = {
        id: Date.now() + Math.random(),
        type: creatureType,
        x,
        y,
        size,
        speed,
        directionX,
        directionY,
      };
      const updatedCreatures = [...prevCreatures, newCreature];
      return updatedCreatures.slice(-MAX_CREATURES); // 최대 생물체 수 유지
    });
  }, [settings.speedMultiplier, setCreatures]);

  const moveCreatures = useCallback(() => {
    if (!gameAreaRef.current) return;

    const gameArea = gameAreaRef.current;
    const areaWidth = gameArea.clientWidth;
    const areaHeight = gameArea.clientHeight;

    setCreatures((prevCreatures) => {
      return prevCreatures.map((creature) => {
        let newX = creature.x + creature.speed * creature.directionX;
        let newY = creature.y + creature.speed * creature.directionY;

        // 벽에 부딪히면 방향 반전
        if (newX < 0 || newX + creature.size > areaWidth) {
          creature.directionX *= -1;
          newX = creature.x + creature.speed * creature.directionX; // 반전된 방향으로 다시 이동
        }
        if (newY < 0 || newY + creature.size > areaHeight) {
          creature.directionY *= -1;
          newY = creature.y + creature.speed * creature.directionY; // 반전된 방향으로 다시 이동
        }

        return { ...creature, x: newX, y: newY };
      });
    });
  }, [setCreatures]);

  const gameLoop = useCallback((currentTime: DOMHighResTimeStamp) => {
    const deltaTime = currentTime - lastSpawnTimeRef.current;

    if (gameState.isGameStarted && !gameState.isGameEnded) {
      if (deltaTime > settings.spawnInterval) {
        spawnCreature();
        lastSpawnTimeRef.current = currentTime;
      }
      moveCreatures();
    }
    animationFrameRef.current = requestAnimationFrame(gameLoop);
  }, [gameState.isGameStarted, gameState.isGameEnded, settings.spawnInterval, spawnCreature, moveCreatures]);

  useEffect(() => {
    if (gameState.isGameStarted) {
      lastSpawnTimeRef.current = performance.now();
      animationFrameRef.current = requestAnimationFrame(gameLoop);
      intervalRef.current = setInterval(() => {
        setTimeRemaining((prevTime) => {
          if (prevTime <= 1) {
            clearInterval(intervalRef.current!);
            setIsGameEnded(true);
            // 게임 종료 시 점수 전송
            postScore(userName, gameState.score, difficulty);
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [gameState.isGameStarted, gameState.score, difficulty, userName, setTimeRemaining, setIsGameEnded, gameLoop]);

  const handleCreatureClick = useCallback((id: number, type: Creature['type']) => {
    if (!gameState.isGameStarted || gameState.isGameEnded) return;

    setCreatures((prevCreatures) => prevCreatures.filter((creature) => creature.id !== id));

    const scoreChange = settings.hitScore[type];
    setScore((prevScore) => prevScore + scoreChange);
  }, [gameState.isGameStarted, gameState.isGameEnded, settings.hitScore, setScore, setCreatures]);

  const postScore = async (name: string, score: number, difficulty: Difficulty) => {
    try {
      await fetch(`${backendUrl}/api/scores`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, score, difficulty }),
      });
      fetchRankings(); // 점수 등록 후 랭킹 다시 가져오기
    } catch (error) {
      console.error('Failed to post score:', error);
    }
  };

  const handleRestartGame = () => {
    resetGame();
    // 게임 시작 상태를 직접 토글하지 않고, 홈 페이지에서 다시 시작하도록 유도
    router.push('/');
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white p-4">
      <div className="w-full max-w-4xl bg-gray-800 rounded-lg shadow-lg p-6 relative">
        {/* 게임 정보창 */}
        <div className="grid grid-cols-4 gap-4 mb-4 text-center text-lg font-semibold">
          <div>유저: {userName}</div>
          <div>난이도: {difficulty.toUpperCase()}</div>
          <div>점수: {gameState.score}</div>
          <div>시간: {gameState.timeRemaining}s</div>
        </div>

        {/* 게임 영역 */}
        <div
          ref={gameAreaRef}
          className="relative w-full aspect-video bg-gray-700 rounded-md overflow-hidden border-4 border-blue-500 mb-6"
        >
          {!gameState.isGameStarted && !gameState.isGameEnded && (
            <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-70">
              <button
                className="px-8 py-4 bg-green-500 text-white text-2xl font-bold rounded-lg hover:bg-green-600 transition-colors"
                onClick={() => setIsGameStarted(true)}
              >
                시작
              </button>
            </div>
          )}
          {gameState.isGameEnded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-70 text-white text-3xl font-bold">
              <p className="mb-4">게임 종료!</p>
              <p className="mb-6">최종 점수: {gameState.score}</p>
              <button
                className="px-6 py-3 bg-blue-500 text-white text-xl font-bold rounded-lg hover:bg-blue-600 transition-colors"
                onClick={handleRestartGame}
              >
                다시하기
              </button>
            </div>
          )}
          {gameState.isGameStarted && !gameState.isGameEnded &&
            creatures.map((creature) => (
              <div
                key={creature.id}
                onClick={() => handleCreatureClick(creature.id, creature.type)}
                style={{
                  transform: `translate(${creature.x}px, ${creature.y}px)`,
                  width: `${creature.size}px`,
                  height: `${creature.size}px`,
                  position: 'absolute',
                }}
              >
                <Creature type={creature.type} x={0} y={0} size={creature.size} />
              </div>
            ))}
        </div>

        {/* 랭킹창 */}
        <div className="bg-gray-700 p-4 rounded-md">
          <h2 className="text-2xl font-bold mb-4 text-center">랭킹 (난이도: {difficulty.toUpperCase()})</h2>
          {gameState.currentRankings.length === 0 ? (
            <p className="text-center text-gray-400">랭킹 데이터가 없습니다.</p>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-600">
                  <th className="py-2">순위</th>
                  <th className="py-2">유저 이름</th>
                  <th className="py-2">점수</th>
                </tr>
              </thead>
              <tbody>
                {gameState.currentRankings.map((entry) => (
                  <tr key={entry.rank} className="border-b border-gray-700 last:border-b-0">
                    <td className="py-2">{entry.rank}</td>
                    <td className="py-2">{entry.name}</td>
                    <td className="py-2">{entry.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
