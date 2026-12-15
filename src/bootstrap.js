import './style.css';
import './loading-screen.css';
import {installGameResilience} from './game-resilience.js';
import {initLanguage} from './i18n.js';

initLanguage(); // EN / DA (Copenhagen): with Danish chosen the dictionary loads beside the game, not after it

const resilience=installGameResilience();
import('./main.js').catch(error=>resilience.fail(error,'startup'));
