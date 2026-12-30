import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import App from './App.jsx'
import './styles.css'
import './dialogs.css'
import './responsive.css'
import './explore.css'

createRoot(document.getElementById('root')).render(<App />)
