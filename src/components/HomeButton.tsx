import { useNavigate } from 'react-router-dom';
import './HomeButton.css';

export function HomeButton() {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className="home-button"
      onClick={() => navigate('/')}
      aria-label="Go to home page"
      title="Home"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 10.5L12 3l9 7.5" />
        <path d="M5 9.5V21h14V9.5" />
        <path d="M10 21v-6h4v6" />
      </svg>
      <span>Home</span>
    </button>
  );
}
