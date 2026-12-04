import styles from '../Admin.module.css'
import { useTranslation } from 'react-i18next'

const TABS = [
  { key: 'add', label: 'Add Pokemon', shortLabel: 'Add', translationKey: 'admin.addPokemon' },
  { key: 'edit', label: 'Edit Player', shortLabel: 'Edit', translationKey: 'admin.editPlayer' },
  { key: 'current_members', label: 'Current Members', shortLabel: 'Members', translationKey: 'admin.currentMembers' },
  { key: 'streamers', label: 'Streamers', translationKey: 'navigation.streamers' },
  { key: 'events', label: 'Events', translationKey: 'navigation.events' },
  { key: 'osw', label: 'OSW Planner', shortLabel: 'OSW', translationKey: 'officialShinyWarsPlanner.title' },
  { key: 'bounties', label: 'Bounties', shortLabel: 'Bounties', translationKey: 'navigation.bounties' },
  { key: 'themes', label: 'Themes', shortLabel: 'Themes', translationKey: 'navigation.themes' },
  { key: 'log', label: 'Admin Log', shortLabel: 'Log', translationKey: 'admin.adminLog' },
  { key: 'json', label: 'Advanced (JSON)', shortLabel: 'Advanced', translationKey: 'admin.advancedJson' },
  { key: 'access', label: 'Access', shortLabel: 'Access', translationKey: 'admin.accessControl' },
]

export default function TabBar({ activeTab, onTabChange, visibleTabs = null }) {
  const { t } = useTranslation()
  const filteredTabs = Array.isArray(visibleTabs)
    ? TABS.filter(tab => visibleTabs.includes(tab.key))
    : TABS

  return (
    <div className={styles.tabBar}>
      {filteredTabs.map(tab => (
        <button
          key={tab.key}
          className={`${styles.tab} ${activeTab === tab.key ? styles.tabActive : ''}`}
          onClick={() => onTabChange(tab.key)}
        >
          <span className={styles.tabLabelFull}>{t(tab.translationKey)}</span>
          <span className={styles.tabLabelShort}>{tab.shortLabel ? t(tab.translationKey) : t(tab.translationKey)}</span>
        </button>
      ))}
    </div>
  )
}
