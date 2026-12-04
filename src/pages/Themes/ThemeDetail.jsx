import React, { useState, useEffect } from 'react';
import { useDocumentHead } from '../../hooks/useDocumentHead';
import { useTranslation } from 'react-i18next';
import { useParams, Link } from 'react-router-dom';
import styles from './ThemeDetail.module.css';
import BackButton from '../../components/BackButton/BackButton';

const WORKER_THEME_ENDPOINT = 'https://adminpage.hypersmmo.workers.dev/admin/themes';

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export default ThemeDetail;


function ThemeDetail() {
  const { t } = useTranslation()
  const { slug } = useParams();
  const [themeData, setThemeData] = useState({});
  const [theme, setTheme] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Set document head for SEO
  useDocumentHead({
    title: theme ? `${theme.name} | PokeMMO Theme by ${theme.author || 'Team Synergy'} | Team Synergy` : 'Theme Detail',
    description: theme
      ? `${(theme.description || '').trim()} A PokeMMO theme by ${theme.author || 'a community member'} shared on Team Synergy - preview it and download it free.`.trim()
      : 'View details for this PokeMMO theme.',
    canonicalPath: theme ? `/themes/${slug}/` : '/themes/',
    robots: !loading && !theme ? 'noindex, follow' : undefined,
  });

  // Fetch all theme data
  useEffect(() => {
    async function fetchThemeData() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(WORKER_THEME_ENDPOINT);
        if (!res.ok) throw new Error(`Failed to fetch theme data: ${res.status}`);
        const data = await res.json();
        setThemeData(data);

        // Find the theme matching the slug
        let found = null;
        for (const [category, items] of Object.entries(data)) {
          for (const item of Object.values(items)) {
            if (slugify(item.name) === slug) {
              found = { ...item, category };
              break;
            }
          }
          if (found) break;
        }
        setTheme(found);
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchThemeData();
  }, [slug]);

  if (loading) return <div className={styles.detailPage}>{t('themes.loading')}</div>;
  if (error || !theme) return <div className={styles.notFound}>{t('themes.notFound')}</div>;

  return (
    <div className={styles.detailPage}>
      <Link to="/themes/" className={styles.backButtonWrapper}>
        {t('themes.backToThemes')}
      </Link>
      <h1>{theme.name}</h1>
      <div className={styles.previewRow}>
        <img
          src={theme.previewImage || '/placeholder.png'}
          alt={theme.name}
          className={styles.previewImg}
        />
        <div className={styles.infoBox}>
          <div><strong>{t('themes.category')}</strong> {theme.category}</div>
          <div><strong>{t('themes.author')}</strong> {theme.author}</div>
        </div>
      </div>
      <p className={styles.desc}>{theme.description}</p>
      {/* Detailed Images Section */}
      {Array.isArray(theme.detailedImages) && theme.detailedImages.length > 0 && (
        <div className={styles.detailedImagesSection} style={{ margin: '2rem 0' }}>
          <h2 style={{ marginBottom: '1rem' }}>{t('themes.detailedImages')}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', justifyContent: 'center' }}>
            {theme.detailedImages.map((img, idx) => (
              <div key={idx} className={styles.detailedImageCard} style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.10)', borderRadius: 8, padding: 16, maxWidth: 340, minWidth: 220, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <img
                  src={img}
                  alt={t('themes.detailedView', { number: idx + 1 })}
                  className={styles.detailedImageZoom}
                  style={{ width: '100%', maxWidth: 600, maxHeight: 600, objectFit: 'contain', borderRadius: 6, marginBottom: 12 }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {theme.link && (
        <div style={{ marginTop: '2rem', textAlign: 'center' }}>
          <a
            href={theme.link}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.linkButton}
          >
            Link
          </a>
        </div>
      )}
    </div>
  );
}

