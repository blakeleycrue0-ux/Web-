import { Link } from 'react-router-dom'
import { library } from '../data'

export function Credits() {
  const withPhoto = library.filter((r) => r.photo)
  const without = library.filter((r) => !r.photo)
  return (
    <div className="credits">
      <header className="ex-head"><h1 className="display ex-title">Créditos de imágenes</h1>
        <p className="muted" style={{ maxWidth: '62ch' }}>Solo se usan fotografías reales. Las de recetas proceden de Wikimedia Commons con licencias libres y enlazan a su archivo original. La aplicación no usa imágenes generadas con IA.</p></header>
      <ul className="credit-list">
        {withPhoto.map((r) => (
          <li key={r.id}><Link to={`/app/receta/${r.id}`} className="link-u">{r.title}</Link><span className="muted small"> — {r.photo!.generated ? 'Generada con IA' : <>{r.photo!.credit} · {r.photo!.license} · <a className="link-u" href={r.photo!.sourceUrl} target="_blank" rel="noreferrer noopener">archivo original</a></>}</span></li>
        ))}
      </ul>
      {without.length > 0 && (<><h2 className="ed-h" style={{ marginTop: 32 }}>Recetas aún sin fotografía ({without.length})</h2><p className="muted small">{without.map((r) => r.title).join(' · ')}</p></>)}
    </div>
  )
}
