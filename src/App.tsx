import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Landing } from './pages/Landing'
import { Home } from './pages/Home'
import { Explore } from './pages/Explore'
import { RecipePage } from './pages/RecipePage'
import { MyRecipes } from './pages/MyRecipes'
import { Editor } from './pages/Editor'
import { CookMode } from './pages/CookMode'
import { Assistant } from './pages/Assistant'
import { Tools } from './pages/Tools'
import { TechSheet } from './pages/TechSheet'
import { Credits } from './pages/Credits'

export function App() {
  return (
    <Routes>
      {/* Presentación pública */}
      <Route path="/" element={<Landing />} />
      {/* Aplicación */}
      <Route path="/app/cocinar/:id" element={<CookMode />} />
      <Route path="/app" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="explorar" element={<Explore />} />
        <Route path="receta/:id" element={<RecipePage />} />
        <Route path="mis-recetas" element={<MyRecipes />} />
        <Route path="mis-recetas/nueva" element={<Editor />} />
        <Route path="mis-recetas/:id/editar" element={<Editor />} />
        <Route path="asistente" element={<Assistant />} />
        <Route path="herramientas/:tool?" element={<Tools />} />
        <Route path="ficha/:id" element={<TechSheet />} />
        <Route path="creditos" element={<Credits />} />
        <Route path="*" element={<Home />} />
      </Route>
      <Route path="*" element={<Landing />} />
    </Routes>
  )
}
