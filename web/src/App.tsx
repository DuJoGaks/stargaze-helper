import { useEffect, useState } from 'react';

export default function App() {
  const [health, setHealth] = useState('확인 중…');
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((j) => setHealth(j.db ? 'API·DB 정상' : 'DB 오류'))
      .catch(() => setHealth('API 연결 실패'));
  }, []);
  return <main style={{ padding: 24 }}><h1>별빛 지도</h1><p>{health}</p></main>;
}
