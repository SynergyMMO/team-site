import styles from '../RegionMaps.module.css'
import { useTranslation } from 'react-i18next'

export default function MapFilters({
  filters,
  onChangeFilters,
  availableTypes,
  availableRarities,
  shinyTierOptions,
  regionName,
  debugMode,
  onChangeDebugMode,
}) {
  const { t } = useTranslation()

  const formatTypeName = (type) => {
    if (!type) return ""
    const lowerType = type.toLowerCase()
    return t(`types.${lowerType}`, type.charAt(0).toUpperCase() + type.slice(1))
  }

  return (
    <section className={styles.panelCard}>
      <h2 className={styles.panelTitle}>{t('regionMaps.filters')}</h2>
      <p className={styles.panelSubtle}>{t('regionMaps.showingDataFor')} {regionName}</p>

      <label className={styles.toggleRow}>
        <input
          type="checkbox"
          checked={filters.showSpawns}
          onChange={(event) => onChangeFilters({ showSpawns: event.target.checked })}
        />
        {t('regionMaps.showPokemonSpawnFiltering')}
      </label>

      <label className={styles.toggleRow}>
        <input
          type="checkbox"
          checked={filters.showMarkers}
          onChange={(event) => onChangeFilters({ showMarkers: event.target.checked })}
        />
        {t('regionMaps.showCityMarkers')}
      </label>

      <label className={styles.toggleRow}>
        <input
          type="checkbox"
          checked={filters.showPaths}
          onChange={(event) => onChangeFilters({ showPaths: event.target.checked })}
        />
        {t('regionMaps.showSuggestedPaths')}
      </label>

      <label className={styles.toggleRow}>
        <input
          type="checkbox"
          checked={debugMode}
          onChange={(event) => onChangeDebugMode(event.target.checked)}
        />
        {t('regionMaps.debugMode')}
      </label>

      <div className={styles.controlBlock}>
        <label className={styles.controlLabel} htmlFor="pokemon-name-filter">{t('regionMaps.pokemonName')}</label>
        <input
          id="pokemon-name-filter"
          className={styles.textInput}
          placeholder={t('common.searchPokemonShort')}
          value={filters.pokemonSearch}
          onChange={(event) => onChangeFilters({ pokemonSearch: event.target.value })}
        />
      </div>

      <div className={styles.controlBlock}>
        <p className={styles.controlLabel}>{t('regionMaps.types')}</p>
        <div className={styles.chipGrid}>
          {availableTypes.map((type) => (
            <button
              key={type}
              type="button"
              className={`${styles.chip} ${filters.types.has(type) ? styles.chipActive : ''}`}
              onClick={() => onChangeFilters({ typeToggle: type })}
            >
              {formatTypeName(type)}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.controlBlock}>
        <p className={styles.controlLabel}>{t('regionMaps.rarity')}</p>
        <div className={styles.chipGrid}>
          {availableRarities.map((rarity) => (
            <button
              key={rarity}
              type="button"
              className={`${styles.chip} ${filters.rarities.has(rarity) ? styles.chipActive : ''}`}
              onClick={() => onChangeFilters({ rarityToggle: rarity })}
            >
              {rarity}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.controlBlock}>
        <p className={styles.controlLabel}>{t('regionMaps.shinyTier')}</p>
        <div className={styles.chipGrid}>
          {shinyTierOptions.map((tier) => (
            <button
              key={tier}
              type="button"
              className={`${styles.chip} ${filters.shinyTiers.has(tier) ? styles.chipActive : ''}`}
              onClick={() => onChangeFilters({ shinyTierToggle: tier })}
            >
              {t('regionMaps.tier', { tier })}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
