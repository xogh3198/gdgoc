"use client";

import { useGame } from "./context/GameContext";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";

export default function HomePage() {
  const { gameState, setUserName, setDifficulty, resetGame } = useGame();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    resetGame(); // 페이지 로드 시 게임 상태 초기화
  }, [resetGame]);

  const handleStartGame = () => {
    if (gameState.userName.trim() !== '') {
      router.push(`/game?name=${gameState.userName}&difficulty=${gameState.difficulty}`);
    }
  };

  if (!isClient) {
    return null; // 클라이언트 측 렌더링을 기다립니다.
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24 bg-gray-900 text-white">
      <div className="z-10 w-full max-w-2xl items-center justify-between font-mono text-sm lg:flex flex-col space-y-8">
        <h1 className="text-5xl font-bold mb-8">Mosquito Smasher</h1>
        
        <p className="text-lg mb-4 text-center">
          1분간 날아다니는 모기를 잡아 최고 점수에 도전하세요!
        </p>
        <p className="text-lg mb-8 text-center">
          벌을 잡으면 점수가 감점되니 조심하세요!
        </p>

        <div className="w-full max-w-sm flex flex-col space-y-4">
          <input
            type="text"
            placeholder="유저 이름을 입력하세요 (10자 이내)"
            className="p-3 rounded-md bg-gray-800 border border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 text-lg text-center"
            value={gameState.userName}
            onChange={(e) => setUserName(e.target.value.slice(0, 10))}
            maxLength={10}
          />

          <div className="flex justify-center space-x-4 mb-6">
            <button
              className={`px-6 py-3 rounded-md text-lg font-semibold ${gameState.difficulty === 'easy' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
              onClick={() => setDifficulty('easy')}
            >
              Easy
            </button>
            <button
              className={`px-6 py-3 rounded-md text-lg font-semibold ${gameState.difficulty === 'medium' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
              onClick={() => setDifficulty('medium')}
            >
              Medium
            </button>
            <button
              className={`px-6 py-3 rounded-md text-lg font-semibold ${gameState.difficulty === 'hard' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
              onClick={() => setDifficulty('hard')}
            >
              Hard
            </button>
          </div>

          <button
            className={`w-full py-4 rounded-md text-xl font-bold ${gameState.userName.trim() === '' ? 'bg-gray-500 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'}`}
            onClick={handleStartGame}
            disabled={gameState.userName.trim() === ''}
          >
            게임 시작
          </button>
        </div>
      </div>
    </main>
  );
}
