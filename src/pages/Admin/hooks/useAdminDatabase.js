 import { useState, useCallback, useRef, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API } from '../../../api/endpoints';
import generationData from '../../../data/generation.json';
import oswCaughtData from '../../../data/osw-caught.json';
import { saveShinyDatabase } from './saveShinyDatabase.js';



// ---------------- HELPERS ----------------
function recalcShinyCount(player) {
  const shinies = player?.shinies;
  if (!shinies) return 0;
  return Object.values(shinies).filter(s => s.Sold !== 'Yes').length;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function toCategoryLabel(value) {
  if (!value) return '';
  const cleaned = String(value).trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return '';
  if (cleaned === 'perm') return 'Perm';
  const monthMatch = MONTH_NAMES.find(m => m.toLowerCase() === cleaned);
  if (monthMatch) return monthMatch;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function getIdPrefix(id) {
  if (!id) return '';
  const match = String(id).trim().match(/^([a-z]+)/i);
  return match ? match[1].toLowerCase() : '';
}

function getBountyCategory(bounty) {
  const idPrefix = getIdPrefix(bounty?.id);
  if (idPrefix) {
    const fromId = toCategoryLabel(idPrefix);
    if (fromId) return fromId;
  }
  if (bounty?.perm) return 'Perm';
  const fromMonth = toCategoryLabel(bounty?.month);
  return fromMonth || 'Uncategorized';
}

function normalizeBountyEntry(bounty) {
  const category = getBountyCategory(bounty);
  const normalized = { ...bounty };

  if (category === 'Perm') {
    normalized.perm = true;
    normalized.month = '';
  } else {
    normalized.perm = false;
    normalized.month = category;
  }

  return normalized;
}

function flattenBounties(input) {
  if (Array.isArray(input)) return input;
  if (input && typeof input === 'object') {
    return Object.values(input).flatMap(list => (Array.isArray(list) ? list : []));
  }
  return [];
}

function normalizeBountiesData(input) {
  const grouped = {};
  const allBounties = flattenBounties(input)
    .filter(Boolean)
    .map(normalizeBountyEntry);

  allBounties.forEach((bounty) => {
    const category = getBountyCategory(bounty);
    if (!grouped[category]) grouped[category] = [];
    grouped[category].push(bounty);
  });

  if (!grouped.Perm) grouped.Perm = [];
  return grouped;
}

function normalizeOswPlannerData(input) {
  return input && typeof input === 'object' && !Array.isArray(input)
    ? input
    : {};
}

function hasOswTeams(input) {
  return Object.keys(normalizeOswPlannerData(input)).length > 0;
}

function normalizeOswPlayerName(value) {
  return String(value || '').trim().toLowerCase();
}

function parseOswEntry(entry) {
  if (Array.isArray(entry)) {
    return {
      player: String(entry[0] || ''),
      pokemon: String(entry[1] || ''),
    };
  }

  if (entry && typeof entry === 'object') {
    return {
      player: String(entry.player || entry.Player || entry.trainer || entry.Trainer || ''),
      pokemon: String(entry.pokemon || entry.Pokemon || entry.name || entry.Name || ''),
    };
  }

  if (typeof entry === 'string') {
    return {
      player: '',
      pokemon: String(entry),
    };
  }

  return {
    player: '',
    pokemon: '',
  };
}

function findCanonicalOswPlayerName(teamData, playerName) {
  const normalizedPlayerName = normalizeOswPlayerName(playerName);
  if (!normalizedPlayerName) return '';

  const tierKeys = Object.keys(teamData || {}).filter((key) => /^Tier\s+\d+$/i.test(key));

  for (const tierKey of tierKeys) {
    const entries = Array.isArray(teamData[tierKey]) ? teamData[tierKey] : [];
    for (const entry of entries) {
      const parsed = parseOswEntry(entry);
      const existingPlayer = String(parsed.player || '').trim();
      if (!existingPlayer) continue;
      if (normalizeOswPlayerName(existingPlayer) === normalizedPlayerName) {
        return existingPlayer;
      }
    }
  }

  return String(playerName || '').trim();
}

// ---------------- HOOK ----------------
export default function useAdminDB(auth) {
  const queryClient = useQueryClient();
  // --- Database / Streamers / Events / Log / Bounties ---
  const [database, setDatabase] = useState({});
  const [streamersDB, setStreamersDB] = useState({});
  const [eventDB, setEventDB] = useState([]);
  const [themesDB, setThemesDB] = useState({});
  const [logData, setLogData] = useState([]);
  const [oswPlannerData, setOswPlannerData] = useState(() => deepClone(oswCaughtData));
  const [adminAccessConfig, setAdminAccessConfig] = useState({ fullAccessUsers: [], restrictedTabs: ['osw'] });
  const [availableAdminUsers, setAvailableAdminUsers] = useState([]);
  const [allAdminTabs, setAllAdminTabs] = useState(['osw']);
  // Bounties are stored by dynamic category key (month names + Perm)
  const [bounties, setBounties] = useState({ Perm: [] });
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);


  // --- Current Members ---
  const [members, setMembers] = useState([]);
  const [isMembersLoading, setIsMembersLoading] = useState(false);
    // ---------------- POST HELPER ----------------
  const postData = useCallback(async (endpoint, payload) => {
    if (endpoint === API.updateDatabase) {
      const result = await saveShinyDatabase(payload);
      if (result?.success || result?.databaseSaved) {
        if (result.databaseSaved) setDatabase(payload.data);
        await queryClient.invalidateQueries({ queryKey: ['database'] });
      }
      return result;
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`POST ${endpoint} failed: ${res.status}`);
    const text = await res.text();
    let result;
    try { result = JSON.parse(text); } catch { return text; }
    return result;
  }, [queryClient]);

  
  const snapshotRef = useRef(null);
  // ---------------- SNAPSHOT / UNDO ----------------
  const saveSnapshot = useCallback(() => {
    snapshotRef.current = {
      database: deepClone(database),
      streamersDB: deepClone(streamersDB),
      eventDB: deepClone(eventDB),
      members: deepClone(members),
    };
  }, [database, streamersDB, eventDB, members]);

  const undo = useCallback(async () => {
  // ...existing code...

  // --- Current Members ---
  const [members, setMembers] = useState([]);
  const [isMembersLoading, setIsMembersLoading] = useState(false);

  // ---------------- SNAPSHOT / UNDO ----------------
  }, [auth, postData]);


  // ---------------- LOGGING ----------------
  const logAdminAction = useCallback(async (action) => {
    if (!auth) return;
    const optimisticEntry = { admin: auth.name || auth.username, action, time: new Date().toISOString() };
    setLogData(prev => [optimisticEntry, ...(prev || [])]);
    try {
      await fetch(API.adminLog, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: auth.name || auth.username, password: auth.password, action }),
      });
    } catch (err) {
      console.warn("Failed to log admin action:", err);
    }
  }, [auth]);
   // ---------------- UPDATE FULL DATABASE ----------------
  const updateFullDatabase = useCallback(async (newDatabase, customAction) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      // Recalculate shiny counts for all players
      Object.keys(newDatabase).forEach(p => {
        newDatabase[p].shiny_count = recalcShinyCount(newDatabase[p]);
      });
      const result = await postData(API.updateDatabase, {
        username: auth.name || auth.username,
        password: auth.password,
        data: newDatabase,
        action: customAction || 'Full database overwrite',
      });
      if (result.success) {
        setDatabase(newDatabase);
        await logAdminAction(customAction || 'Full database overwrite');
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, postData, saveSnapshot, logAdminAction]);

  // ---------------- UPDATE FULL STREAMERS ----------------
  const updateFullStreamers = useCallback(async (newStreamersDB) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      const result = await postData(API.updateStreamers, {
        username: auth.name || auth.username,
        password: auth.password,
        data: newStreamersDB,
        action: 'Full streamersDB overwrite',
      });
      if (result.success) {
        setStreamersDB(newStreamersDB);
        await logAdminAction('Full streamersDB overwrite');
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, postData, saveSnapshot, logAdminAction]);



  
  // ---------------- LOAD DATABASE ----------------
  const loadDatabase = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dbRes, streamersRes, logRes] = await Promise.all([
        fetch(API.database),
        fetch(API.streamers),
        fetch(API.adminLog),
      ]);
      if (!dbRes.ok) throw new Error(`Failed to fetch database: ${dbRes.status}`);
      if (!streamersRes.ok) throw new Error(`Failed to fetch streamers: ${streamersRes.status}`);
      if (!logRes.ok) throw new Error(`Failed to fetch admin log: ${logRes.status}`);

      const db = await dbRes.json();
      const str = await streamersRes.json();
      const log = await logRes.json();

      Object.keys(db).forEach(p => { db[p].shiny_count = recalcShinyCount(db[p]); });

      const rawStreamers = {};
      Object.entries(str).forEach(([key, val]) => {
        if (key !== 'live' && key !== 'offline') rawStreamers[key] = val;
      });
      [...(str.live || []), ...(str.offline || [])].forEach(s => {
        if (s.twitch_username) rawStreamers[s.twitch_username] = s;
      });

      setDatabase(db);
      setStreamersDB(rawStreamers);
      setLogData(log.log || []);
      return { db, str, log: log.log || [] };
    } finally { setIsLoading(false); }
  }, []);

  // ---------------- PLAYER MANAGEMENT ----------------
  const addShiny = useCallback(async (playerName, shinyData) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      const db = deepClone(database);
      if (!db[playerName]) db[playerName] = { shiny_count: 0, shinies: {} };
      const existingIds = Object.keys(db[playerName].shinies).map(Number);
      const nextId = existingIds.length > 0 ? Math.max(...existingIds) + 1 : 1;
      db[playerName].shinies[nextId] = shinyData;
      db[playerName].shiny_count = recalcShinyCount(db[playerName]);

      const result = await postData(API.updateDatabase, { username: auth.name || auth.username, password: auth.password, data: db, action: `Added ${shinyData.Pokemon} for ${playerName}` });
      if (result.success) {
        setDatabase(db);
        await logAdminAction(`Added ${shinyData.Pokemon} for ${playerName}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, database, postData, saveSnapshot, logAdminAction]);

  // ---------------- EDIT SHINY ----------------
  const editShiny = useCallback(async (playerName, shinyId, shinyData) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      const db = deepClone(database);
      if (!db[playerName] || !db[playerName].shinies[shinyId]) {
        return { success: false, error: 'Shiny not found' };
      }
      db[playerName].shinies[shinyId] = shinyData;
      db[playerName].shiny_count = recalcShinyCount(db[playerName]);
      const result = await postData(API.updateDatabase, {
        username: auth.name || auth.username,
        password: auth.password,
        data: db,
        action: `Edited shiny #${shinyId} for ${playerName}`
      });
      if (result.success) {
        setDatabase(db);
        await logAdminAction(`Edited shiny #${shinyId} for ${playerName}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, database, postData, saveSnapshot, logAdminAction]);

  // ---------------- DELETE SHINY ----------------
  const deleteShiny = useCallback(async (playerName, shinyId) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      const db = deepClone(database);
      if (!db[playerName] || !db[playerName].shinies[shinyId]) {
        return { success: false, error: 'Shiny not found' };
      }
      const shinyName = db[playerName].shinies[shinyId]?.Pokemon || shinyId;
      delete db[playerName].shinies[shinyId];
      db[playerName].shiny_count = recalcShinyCount(db[playerName]);
      const result = await postData(API.updateDatabase, {
        username: auth.name || auth.username,
        password: auth.password,
        data: db,
        action: `Deleted shiny #${shinyId} (${shinyName}) for ${playerName}`
      });
      if (result.success) {
        setDatabase(db);
        await logAdminAction(`Deleted shiny #${shinyId} (${shinyName}) for ${playerName}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, database, postData, saveSnapshot, logAdminAction]);

  // ---------------- REORDER SHINIES ----------------
  const reorderShinies = useCallback(async (playerName, newOrder) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      const db = deepClone(database);
      if (!db[playerName]) return { success: false, error: 'Player not found' };
      // newOrder is an array of shiny IDs in the new order
      const oldShinies = db[playerName].shinies;
      const reordered = {};
      // UI is displayed latest -> oldest (highest ID first), so when we
      // reassign numeric IDs we must map the first dragged row to the highest ID.
      const total = newOrder.length;
      newOrder.forEach((id, idx) => {
        const newId = total - idx;
        reordered[newId] = { ...oldShinies[id] };
      });
      db[playerName].shinies = reordered;
      const result = await postData(API.updateDatabase, {
        username: auth.name || auth.username,
        password: auth.password,
        data: db,
        action: `Reordered shinies for ${playerName}`
      });
      if (result.success) {
        setDatabase(db);
        await logAdminAction(`Reordered shinies for ${playerName}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, database, postData, saveSnapshot, logAdminAction]);

  // ---------------- DELETE PLAYER ----------------
  const deletePlayer = useCallback(async (playerName) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      const db = deepClone(database);
      if (!db[playerName]) return { success: false, error: 'Player not found' };
      delete db[playerName];
      const result = await postData(API.updateDatabase, {
        username: auth.name || auth.username,
        password: auth.password,
        data: db,
        action: `Deleted player ${playerName}`
      });
      if (result.success) {
        setDatabase(db);
        await logAdminAction(`Deleted player ${playerName}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, database, postData, saveSnapshot, logAdminAction]);

  // ---------------- STREAMER MANAGEMENT ----------------
  const addStreamer = useCallback(async (pokeName, twitchName) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      const str = deepClone(streamersDB);
      str[pokeName] = { twitch_username: twitchName, profile_image_url: '', last_stream_title: null, last_viewer_count: 0, live: false };
      const result = await postData(API.updateStreamers, { username: auth.name, password: auth.password, data: str, action: `Added streamer ${pokeName}` });
      if (result.success) {
        setStreamersDB(str);
        await logAdminAction(`Added streamer ${pokeName}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, streamersDB, postData, saveSnapshot]);

  const deleteStreamer = useCallback(async (pokeName) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    saveSnapshot(); setIsMutating(true);
    try {
      const str = deepClone(streamersDB);
      if (!str[pokeName]) return { success: false, error: 'Streamer not found' };
      delete str[pokeName];
      const result = await postData(API.updateStreamers, { username: auth.name, password: auth.password, data: str, action: `Deleted streamer ${pokeName}` });
      if (result.success) {
        setStreamersDB(str);
        await logAdminAction(`Deleted streamer ${pokeName}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, streamersDB, postData, saveSnapshot]);

  const editStreamer = useCallback(async (oldPokeName, newPokeName, newTwitchName) => {
  if (!auth) return { success: false, error: 'Unauthorized' };

  saveSnapshot();
  setIsMutating(true);

  try {
    const str = deepClone(streamersDB);

    if (!str[oldPokeName]) {
      return { success: false, error: 'Streamer not found' };
    }

    // Prevent duplicate key if renaming
    if (oldPokeName !== newPokeName && str[newPokeName]) {
      return { success: false, error: 'A streamer with that name already exists' };
    }

    const updatedStreamer = {
      ...str[oldPokeName],
      twitch_username: newTwitchName
    };

    // Delete old key if renamed
    delete str[oldPokeName];
    str[newPokeName] = updatedStreamer;

    const result = await postData(API.updateStreamers, {
      username: auth.name || auth.username,
      password: auth.password,
      data: str,
      action: `Edited streamer ${oldPokeName} → ${newPokeName}`
    });

    if (result.success) {
      setStreamersDB(str);
      await logAdminAction(`Edited streamer ${oldPokeName} → ${newPokeName}`);
      return { success: true };
    }

    return { success: false, error: 'Server rejected update' };

  } finally {
    setIsMutating(false);
  }
}, [auth, streamersDB, postData, saveSnapshot, logAdminAction]);


  // ---------------- EVENT MANAGEMENT ----------------
  const loadEvents = useCallback(async () => {
    try {
      const res = await fetch(API.events);
      if (!res.ok) throw new Error(`Failed to fetch events: ${res.status}`);
      const events = await res.json();
      setEventDB(events);
      return events;
    } catch (err) {
      console.error("Failed to load events:", err);
      return [];
    }
  }, []);

  const addEvent = useCallback(async (eventData) => {
    if (!auth) return { success: false, error: "Unauthorized" };
    saveSnapshot(); setIsMutating(true);
    try {
      const payload = { username: auth.name, password: auth.password, ...eventData };
      const res = await fetch(API.events, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const newEvent = await res.json();
      if (!res.ok) return { success: false, error: newEvent.error || "Failed" };
      setEventDB(prev => [...prev, newEvent]);
      await logAdminAction(`Added Event Name: ${newEvent.title || newEvent.name || "Unnamed Event"}`);
      return { success: true };
    } finally { setIsMutating(false); }
  }, [auth, saveSnapshot, logAdminAction]);

  const updateEvent = useCallback(async (id, eventData) => {
    if (!auth) return { success: false, error: "Unauthorized" };
    saveSnapshot(); setIsMutating(true);
    try {
      const payload = { username: auth.name, password: auth.password, ...eventData, id };
      const res = await fetch(`${API.events}/update`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await res.json();
      if (!res.ok) return { success: false, error: result.error || "Failed" };
      const updatedEvent = result.event;
      setEventDB(prev => prev.map(e => e.id === id ? updatedEvent : e));
      await logAdminAction(`Updated Event Name: ${updatedEvent.title || updatedEvent.name || "Unnamed Event"} (Change made)`);
      return { success: true };
    } finally { setIsMutating(false); }
  }, [auth, saveSnapshot, logAdminAction]);

  const removeEvent = useCallback(async (id) => {
    if (!auth) return { success: false, error: "Unauthorized" };
    saveSnapshot(); setIsMutating(true);
    try {
      const payload = { username: auth.name, password: auth.password, id };
      const res = await fetch(`${API.events}/delete`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const deleted = await res.json();
      if (!res.ok) return { success: false, error: deleted.error || "Failed" };
      setEventDB(prev => prev.filter(e => e.id !== id));
      await logAdminAction(`Deleted Event Name: ${deleted.event?.title || deleted.event?.name || id}`);
      return { success: true };
    } finally { setIsMutating(false); }
  }, [auth, saveSnapshot, logAdminAction]);

  // ---------------- THEMES MANAGEMENT ----------------
  const loadThemes = useCallback(async () => {
    try {
      const res = await fetch(API.themes);
      if (!res.ok) throw new Error(`Failed to fetch themes: ${res.status}`);
      const data = await res.json();
      setThemesDB(data);
      return data;
    } catch (err) {
      console.error("Failed to load themes:", err);
      return {};
    }
  }, []);

  const saveTheme = useCallback(async (category, themeKey, itemData) => {
    if (!auth) return { success: false, error: "Unauthorized" };
    setIsMutating(true);
    try {
      const updatedCategory = { ...(themesDB[category] || {}), [themeKey]: itemData };
      const result = await postData(API.theme, {
        username: auth.name || auth.username,
        password: auth.password,
        themeId: category,
        data: updatedCategory,
        action: `Saved theme: ${itemData.name}`,
      });
      if (result.success) {
        setThemesDB(prev => ({ ...prev, [category]: updatedCategory }));
        await logAdminAction(`Saved theme "${itemData.name}" in ${category}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, themesDB, postData, logAdminAction]);

  const deleteTheme = useCallback(async (category, themeKey, themeName) => {
    if (!auth) return { success: false, error: "Unauthorized" };
    setIsMutating(true);
    try {
      const updatedCategory = { ...(themesDB[category] || {}) };
      delete updatedCategory[themeKey];
      const result = await postData(API.theme, {
        username: auth.name || auth.username,
        password: auth.password,
        themeId: category,
        data: updatedCategory,
        action: `Deleted theme: ${themeName}`,
      });
      if (result.success) {
        setThemesDB(prev => ({ ...prev, [category]: updatedCategory }));
        await logAdminAction(`Deleted theme "${themeName}" from ${category}`);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally { setIsMutating(false); }
  }, [auth, themesDB, postData, logAdminAction]);

  // ---------------- MEMBERS MANAGEMENT ----------------
  const loadMembers = useCallback(async () => {
    setIsMembersLoading(true);
    try {
      const response = await fetch(API.currentMembers);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setMembers(data.map((member, index) => ({
        id: index.toString(),
        name: typeof member === 'string' ? member : member.name,
        discord: typeof member === 'string' ? '' : member.discord || '',
        details: typeof member === 'string' ? '' : member.details || member.addedInformation || '',
      })));
    } catch (err) {
      console.error("Failed to load members:", err);
      setMembers([]);
    }
    setIsMembersLoading(false);
  }, []);

const saveMembers = useCallback(async (newMembers, actionDescription) => {
  if (!auth?.username && !auth?.name) return false;

  const memberData = newMembers.map(({ name, discord, details, addedInformation }) => ({
    name,
    discord: discord || '',
    details: details || addedInformation || '',
  }));
  try {
    const response = await fetch(API.updateCurrentMembers, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: auth.username || auth.name,
        password: auth.password,
        data: memberData,
        action: actionDescription || "Updated current members",
      }),
    });

    const text = await response.text();
    const result = text ? JSON.parse(text) : {};

    if (result.success) {
      setMembers(newMembers.map((member, index) => ({
        ...member,
        id: index.toString(),
        discord: member.discord || '',
        details: member.details || member.addedInformation || '',
      })));
      return true;
    } else {
      console.error("Failed to save members:", result.error || "Unknown error");
      return false;
    }
  } catch (err) {
    console.error("Error saving members:", err);
    return false;
  }
}, [auth]);





  const addMember = useCallback(async (player) => {
    const newList = [...members, { ...player, id: Date.now().toString() }];
    const success = await saveMembers(newList, `Added member: ${player.name}`);
    return success;
  }, [members, saveMembers]);


  const updateMember = useCallback(async (updatedPlayer) => {
    const newList = members.map(p => (p.id === updatedPlayer.id ? updatedPlayer : p));
    return saveMembers(newList, `Updated member: ${updatedPlayer.name}`);
  }, [members, saveMembers]);

  const deleteMember = useCallback(async (playerId) => {
    const newList = members.filter(p => p.id !== playerId);
    await saveMembers(newList, `Deleted member ID: ${playerId}`);
  }, [members, saveMembers]);

  // ---------------- HELPERS ----------------
  const playerNames = useMemo(() => Object.keys(database).sort(), [database]);
  const getPlayerShinies = useCallback((name) => database[name]?.shinies || {}, [database]);

  const allPokemonNames = useMemo(() => {
    const names = new Map();
    Object.values(generationData).flat(2).forEach(name => {
      names.set(name.toLowerCase(), name.charAt(0).toUpperCase() + name.slice(1).toLowerCase());
    });
    Object.values(database).flatMap(p => Object.values(p.shinies || {}).map(s => s.Pokemon))
      .forEach(name => {
        if (!names.has(name.toLowerCase())) names.set(name.toLowerCase(), name.charAt(0).toUpperCase() + name.slice(1).toLowerCase());
      });
    return [...names.values()].sort();
  }, [database]);

  const hasSnapshot = !!snapshotRef.current;

  
  // ---------------- BOUNTIES CRUD ----------------
  const loadBounties = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(API.bounties, { method: 'GET' }); // GET /bounties
      if (!res.ok) throw new Error('Failed to fetch bounties');
      const data = await res.json();
      const formatted = normalizeBountiesData(data);
      setBounties(formatted);
      return formatted;
    } finally {
      setIsLoading(false);
    }
  }, []);


const saveBounties = useCallback(async (newBounties, action = 'Update bounties') => {
  if (!auth) return { success: false, error: 'Unauthorized' };
  setIsMutating(true);
  try {
    const normalizedBounties = normalizeBountiesData(newBounties);
    const result = await postData(API.updateBounties, {
      username: auth.name || auth.username,
      password: auth.password,
      data: normalizedBounties,
      action,
    });
    if (result.success) {
      setBounties(() => normalizedBounties); // ensure latest state
      await logAdminAction(action);
      return { success: true };
    }
    return { success: false, error: 'Server rejected update' };
  } finally {
    setIsMutating(false);
  }
}, [auth, postData, logAdminAction]);


  const addBounty = useCallback(async (bounty) => {
    const updated = [...flattenBounties(bounties), bounty];
    return await saveBounties(updated, 'Add bounty');
  }, [bounties, saveBounties]);

  const editBounty = useCallback(async (bounty) => {
    const updated = flattenBounties(bounties).map(b => (b.id === bounty.id ? bounty : b));
    return await saveBounties(updated, 'Edit bounty');
  }, [bounties, saveBounties]);


const deleteBounty = useCallback(async (id) => {
  const updated = flattenBounties(bounties).filter(b => String(b.id) !== String(id));

  return await saveBounties(updated, 'Delete bounty');
}, [bounties, saveBounties]);

  // ---------------- OSW PLANNER CRUD ----------------
  const loadOswPlanner = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(API.oswPlannerData, { method: 'GET' });
      if (!res.ok) {
        const fallbackData = deepClone(oswCaughtData);
        setOswPlannerData(fallbackData);
        return fallbackData;
      }

      const data = await res.json();
      const safeData = normalizeOswPlannerData(data);
      const nextData = hasOswTeams(safeData)
        ? safeData
        : deepClone(oswCaughtData);

      setOswPlannerData(nextData);
      return nextData;
    } catch {
      const fallbackData = deepClone(oswCaughtData);
      setOswPlannerData(fallbackData);
      return fallbackData;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const saveOswPlanner = useCallback(async (nextData, action = 'Updated OSW planner data') => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    setIsMutating(true);
    try {
      const safeData = nextData && typeof nextData === 'object' && !Array.isArray(nextData) ? nextData : {};
      const result = await postData(API.updateOswPlannerData, {
        username: auth.name || auth.username,
        password: auth.password,
        data: safeData,
        action,
      });
      if (result.success) {
        setOswPlannerData(safeData);
        await logAdminAction(action);
        return { success: true };
      }
      return { success: false, error: 'Server rejected update' };
    } finally {
      setIsMutating(false);
    }
  }, [auth, postData, logAdminAction]);

  const loadAdminAccessConfig = useCallback(async () => {
    if (!auth) return null;
    setIsLoading(true);
    try {
      const result = await postData(API.adminAccessConfig, {
        username: auth.name || auth.username,
        password: auth.password,
      });

      if (result?.config) {
        setAdminAccessConfig(result.config);
        setAvailableAdminUsers(Array.isArray(result.availableUsers) ? result.availableUsers : []);
        setAllAdminTabs(Array.isArray(result.allTabs) ? result.allTabs : ['osw']);
        return result;
      }

      return result;
    } finally {
      setIsLoading(false);
    }
  }, [auth, postData]);

  const saveAdminAccessConfig = useCallback(async (nextConfig) => {
    if (!auth) return { success: false, error: 'Unauthorized' };
    setIsMutating(true);
    try {
      const result = await postData(API.updateAdminAccessConfig, {
        username: auth.name || auth.username,
        password: auth.password,
        data: nextConfig,
        action: 'Updated admin access config',
      });
      if (result.success) {
        setAdminAccessConfig(result.config || nextConfig);
        await logAdminAction('Updated admin access config');
        return { success: true };
      }
      return { success: false, error: result?.error || 'Server rejected update' };
    } finally {
      setIsMutating(false);
    }
  }, [auth, postData, logAdminAction]);

  const addOswPlannerShiny = useCallback(async ({ teamId, tier, player, pokemon }) => {
    if (!teamId) return { success: false, error: 'Team is required' };
    if (!pokemon || !String(pokemon).trim()) return { success: false, error: 'Pokemon is required' };

    const normalizedTier = Number(tier);
    if (!Number.isFinite(normalizedTier) || normalizedTier < 0 || normalizedTier > 7) {
      return { success: false, error: 'Tier must be between 0 and 7' };
    }

    const tierKey = `Tier ${normalizedTier}`;
    const nextData = deepClone(oswPlannerData || {});
    const requestedPlayer = String(player || '').trim();
    const normalizedPokemon = String(pokemon).trim().toLowerCase();

    if (!nextData[teamId]) {
      nextData[teamId] = {
        name: teamId,
      };
    }

    if (!Array.isArray(nextData[teamId][tierKey])) {
      nextData[teamId][tierKey] = [];
    }

    const canonicalPlayer = findCanonicalOswPlayerName(nextData[teamId], requestedPlayer);
    const normalizedPlayer = normalizeOswPlayerName(canonicalPlayer);

    const duplicateEntry = nextData[teamId][tierKey].some((entry) => {
      const parsed = parseOswEntry(entry);
      return normalizeOswPlayerName(parsed.player) === normalizedPlayer
        && String(parsed.pokemon || '').trim().toLowerCase() === normalizedPokemon;
    });

    if (duplicateEntry) {
      return {
        success: false,
        error: 'This player already has that Pokemon in this tier.',
      };
    }

    nextData[teamId][tierKey].push([canonicalPlayer, String(pokemon).trim()]);

    return saveOswPlanner(
      nextData,
      `Added OSW planner shiny: ${pokemon} (${teamId}, ${tierKey}) for ${canonicalPlayer || 'unassigned'}`
    );
  }, [oswPlannerData, saveOswPlanner]);

  const removeOswPlannerShiny = useCallback(async ({ teamId, tier, index }) => {
    if (!teamId) return { success: false, error: 'Team is required' };

    const normalizedTier = Number(tier);
    if (!Number.isFinite(normalizedTier) || normalizedTier < 0 || normalizedTier > 7) {
      return { success: false, error: 'Tier must be between 0 and 7' };
    }

    const tierKey = `Tier ${normalizedTier}`;
    const nextData = deepClone(oswPlannerData || {});
    const tierList = nextData?.[teamId]?.[tierKey];

    if (!Array.isArray(tierList) || index < 0 || index >= tierList.length) {
      return { success: false, error: 'Entry not found' };
    }

    const removedEntry = tierList[index];
    tierList.splice(index, 1);

    const removedPokemon = Array.isArray(removedEntry)
      ? removedEntry[1]
      : (removedEntry?.pokemon || removedEntry?.Pokemon || removedEntry?.name || removedEntry?.Name || 'entry');

    return saveOswPlanner(
      nextData,
      `Removed OSW planner shiny: ${removedPokemon} (${teamId}, ${tierKey})`
    );
  }, [oswPlannerData, saveOswPlanner]);


  // ---------------- RETURN ----------------
  return {
    // Database / Streamers / Events / Bounties
    database, streamersDB, logData, eventDB, bounties,
    isLoading, isMutating, hasSnapshot,
    loadDatabase, addShiny, editShiny, deleteShiny, reorderShinies, undo,
    addStreamer, deleteStreamer, editStreamer,
    updateFullDatabase, updateFullStreamers,
    playerNames, getPlayerShinies, allPokemonNames,
    loadEvents, addEvent, updateEvent, removeEvent,
    deletePlayer,

    // Themes
    themesDB, loadThemes, saveTheme, deleteTheme,

    // Members
    members, isMembersLoading,
    loadMembers, addMember, updateMember, deleteMember,

    // Bounties
    bounties, loadBounties, addBounty, editBounty, deleteBounty,

    // OSW Planner
    oswPlannerData, loadOswPlanner, saveOswPlanner, addOswPlannerShiny, removeOswPlannerShiny,

    // Access Control
    adminAccessConfig, availableAdminUsers, allAdminTabs, loadAdminAccessConfig, saveAdminAccessConfig,
  };
}
