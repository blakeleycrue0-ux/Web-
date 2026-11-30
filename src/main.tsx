import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles/base.css'
import './styles/shell.css'
import './styles/pages.css'
import { App } from './App'
import { hydrate } from './lib/store'

hydrate().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>,
  )
})
