import { useDocumentHead } from '../../hooks/useDocumentHead'
import styles from './CosmeticViewer.module.css'

export default function CosmeticViewer() {
  useDocumentHead({
    title: 'Cosmetic Viewer - Team Synergy',
    description: 'Browse PokeMMO cosmetics and build an outfit with the Team Synergy cosmetic viewer.',
    canonicalPath: '/cosmetic-viewer',
    robots: 'index, follow',
  })

  return (
    <div className={styles.page}>
      <iframe
        className={styles.viewer}
        src="/cosmetic-viewer-app/index.html"
        title="PokeMMO Cosmetic Viewer"
      />
    </div>
  )
}
