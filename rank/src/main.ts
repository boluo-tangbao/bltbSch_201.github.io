import { createApp } from 'vue'
import App from './App.vue'
// Keep page fragments next to their original base sheet to preserve the cascade.
import './style.css'
import './styles/pages/board-style.css'
import './v2.css'
import './styles/pages/board-v2.css'
import './community.css'
import './manga-theme.css'
import './styles/pages/board-manga-theme.css'
import './browse.css'
import './styles/pages/board-browse.css'
import './hero-layout.css'
import './styles/pages/board-hero-layout.css'

import './design-system.css'
import './action-tools.css'
import './styles/pages/board-action-tools.css'

createApp(App).mount('#app')
