import { createApp } from 'vue'
import Guide from './Guide.vue'
// Keep page fragments next to their original base sheet to preserve the cascade.
import './style.css'
import './v2.css'
import './styles/pages/map-v2.css'
import './community.css'
import './manga-theme.css'
import './styles/pages/map-manga-theme.css'
import './browse.css'
import './styles/pages/map-browse.css'
import './hero-layout.css'
import './styles/pages/map-hero-layout.css'
import './design-system.css'

createApp(Guide).mount('#app')
