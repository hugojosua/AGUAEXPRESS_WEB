import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AppMobile from './AppMobile.jsx'

const isMobileAdmin = import.meta.env.VITE_MOBILE_ADMIN === 'true'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isMobileAdmin ? <AppMobile /> : <App />}
  </StrictMode>,
)