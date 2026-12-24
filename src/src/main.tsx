import { createRoot } from 'react-dom/client';
import './index.css';
import App from './ui/App';
import PetWindow from './pet/PetWindow';

const isPet = new URLSearchParams(location.search).get('win') === 'pet';
document.documentElement.dataset.win = isPet ? 'pet' : 'main';
if (isPet) document.body.classList.add('pet-body');

const root = createRoot(document.getElementById('root')!);
root.render(isPet ? <PetWindow /> : <App />);
