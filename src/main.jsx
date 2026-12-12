import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { loadEditions } from './match-weeks.js'
import { calculateStandings } from './standings.js'
import PlayerPortrait from './PlayerPortrait.jsx'
import { demoPhotos, profileUrl } from './profiles.js'
import { teamLogoUrl } from './team-logos.js'
import './styles.css'

function ClubBadge({ club }) {
  const url = teamLogoUrl(club)
  return url ? <img className="club-logo" src={url} alt={`${club} logo`} loading="lazy" /> : null
}

const columns = [
  ['played', 'MJ', 'Matchs joués'], ['wins', 'V', 'Victoires'],
  ['draws', 'N', 'Matchs nuls'], ['losses', 'D', 'Défaites'],
  ['points', 'Pts', 'Points'], ['goalsFor', 'BP', 'Buts pour'],
  ['goalsAgainst', 'BC', 'Buts contre'], ['difference', 'Diff', 'Différence de buts'],
]

const views = ['matches', 'table', 'statistics', 'teams']
const viewLabels = { matches: 'Matches', table: 'Standings', statistics: 'Statistics', teams: 'Teams/Players' }

function readRoute(hash, editions) {
  const parts = hash.replace(/^#/, '').split('/')
  if (editions.some((edition) => edition.id === parts[0]) && views.includes(parts[1])) {
    return { editionId: parts[0], view: parts[1] }
  }
  if (views.includes(parts[0])) return { editionId: editions[0]?.id, view: parts[0] }
  return { editionId: editions.at(-1)?.id, view: 'matches' }
}

const routeHref = (editionId, view) => `#${editionId}/${view}`

function StandingsTable({ teams }) {
  return (
    <>
      <p className="mobile-hint">Faites défiler le tableau pour voir toutes les statistiques.</p>
      <div className="table-scroll" role="region" aria-label="Classement du tournoi" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Rang</th>
              <th scope="col">Équipe / Joueur</th>
              {columns.map(([key, label, title]) => (
                <th key={key} scope="col" aria-label={title} title={title} className={key}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {teams.map((team) => (
              <tr key={team.team}>
                <td><span className={team.rank === 1 && !team.tied ? 'rank first' : 'rank'}>{team.rank}</span></td>
                <th scope="row">
                  <div className="player-identity">
                    <PlayerPortrait player={team.player} team={team.team} url={team.portrait} />
                    <div className="player-details">
                      <span className="team"><ClubBadge club={team.club} />{team.team}</span>
                      {team.player && <span className="person">{team.player}</span>}
                      {team.club && <span className="club">{team.club}</span>}
                      {team.tied && <span className="club">Égalité non départagée</span>}
                    </div>
                  </div>
                </th>
                {columns.map(([key]) => (
                  <td key={key} className={key}>
                    {key === 'difference' && team[key] > 0 ? '+' + team[key] : team[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function WeekResults({ week }) {
  const complete = week.complete && week.matches.length > 0 &&
    !week.issues.length && week.matches.every((match) => match.cancelled || !match.pending)

  return (
    <section className="notice week">
      <h3>{week.label}</h3>
      <p className="club">{complete ? 'Journée terminée' : week.status === 'ongoing' ? 'Journée en cours · résultats à venir' : week.pendingOnly ? 'Résultats en attente' : 'Journée incomplète'}</p>
      {week.matches.length > 0 ? (
        <ul className="matches">
          {week.matches.map((match) => (
            <li key={match.id} className={match.cancelled ? 'cancelled' : ''}>
              <span className="match-team"><ClubBadge club={match.homeClub} />{match.home}</span>
              <strong>{match.cancelled ? 'Annulé' : match.pending ? 'À jouer' : `${match.homeGoals} – ${match.awayGoals}`}</strong>
              <span className="match-team"><ClubBadge club={match.awayClub} />{match.away}</span>
            </li>
          ))}
        </ul>
      ) : <p>{week.status === 'ongoing'
        ? 'Les affiches et les scores de cette journée seront ajoutés dès réception.'
        : week.pendingOnly ? 'Les résultats de cette journée seront ajoutés dès réception.' : 'Aucun match valide pour cette journée.'}</p>}
      {week.issues.length > 0 && (
        <ul className="week-issues">
          {week.issues.map((issue) => <li key={issue}>{issue}</li>)}
        </ul>
      )}
    </section>
  )
}

function League({ data, retry, view, edition }) {
  const [selectedTeam, setSelectedTeam] = useState(null)
  const [selectedEdition, setSelectedEdition] = useState(Math.max(0, data.weeks.length - 1))
  const { demoData, seasonComplete, roster, weeks } = data
  const hasIssues = weeks.some((week) => week.issues.length > 0)
  const teams = calculateStandings(roster, weeks).map((team) => ({
    ...team, portrait: profileUrl(team.player),
  }))
  const editionTeams = calculateStandings(roster, weeks.slice(0, selectedEdition + 1)).map((team) => ({
    ...team, portrait: profileUrl(team.player),
  }))
  const clubsByTeam = new Map(teams.map((team) => [team.team, team.club]))
  const weeksWithClubLogos = weeks.map((week) => ({
    ...week,
    matches: week.matches.map((match) => ({
      ...match, homeClub: clubsByTeam.get(match.home), awayClub: clubsByTeam.get(match.away),
    })),
  }))
  const hasPlayedMatches = teams.some((team) => team.played > 0)
  const totalMatches = teams.reduce((sum, team) => sum + team.played, 0) / 2
  const totalGoals = teams.reduce((sum, team) => sum + team.goalsFor, 0)
  return (
    <>
      {demoData && <p className="notice demo">Données de démonstration — scores fictifs</p>}
      {view === 'table' && <section id="table" aria-labelledby="standings-heading">
        <div className="edition-switcher" aria-label="Choose standings edition">
          <button aria-label="Previous edition" onClick={() => setSelectedEdition((edition) => Math.max(0, edition - 1))} disabled={selectedEdition <= 0}>‹</button>
          <div className="edition-label">
          <span>{edition.label} · Matchday {weeks.length ? selectedEdition + 1 : 0} of {weeks.length}</span>
            <strong>{weeks[selectedEdition]?.label || 'No editions available'}</strong>
          </div>
          <button aria-label="Next edition" onClick={() => setSelectedEdition((edition) => Math.min(weeks.length - 1, edition + 1))} disabled={selectedEdition >= weeks.length - 1}>›</button>
        </div>
        <h2 id="standings-heading">{selectedEdition === weeks.length - 1 && seasonComplete && !hasIssues ? 'Final standings' : 'Standings'}</h2>
        {demoPhotos && hasPlayedMatches && teams.some((team) => team.portrait) && (
          <p className="club">Photos fictives de démonstration</p>
        )}
        {!editionTeams.some((team) => team.played > 0) && (
          <p className="notice">Aucun résultat enregistré pour cette édition. Le classement se mettra à jour dès que les scores seront ajoutés.</p>
        )}
        {editionTeams.length ? <StandingsTable teams={editionTeams} /> : <p className="notice">Aucune équipe dans cette édition.</p>}
      </section>}
      {view === 'statistics' && <section id="statistics" aria-labelledby="statistics-heading">
        <h2 id="statistics-heading">Statistics</h2>
        <div className="stats-grid">
          <div className="stat-card"><span>Matches played</span><strong>{totalMatches}</strong></div>
          <div className="stat-card"><span>Goals scored</span><strong>{totalGoals}</strong></div>
          <div className="stat-card"><span>Wins recorded</span><strong>{teams.reduce((sum, team) => sum + team.wins, 0)}</strong></div>
          <div className="stat-card"><span>Draws recorded</span><strong>{teams.reduce((sum, team) => sum + team.draws, 0) / 2}</strong></div>
          <div className="stat-card"><span>Goals per match</span><strong>{totalMatches ? (totalGoals / totalMatches).toFixed(1) : '0.0'}</strong></div>
        </div>
      </section>}
      {view === 'teams' && <section id="teams" aria-labelledby="teams-heading">
        <h2 id="teams-heading">Teams / Players</h2>
        <div className="participants-grid">
          {teams.map((team) => <button className="participant-card" key={team.team} onClick={() => setSelectedTeam(team)} aria-label={`View ${team.player || team.team} profile`}>
          <PlayerPortrait player={team.player} team={team.team} url={team.portrait} />
          <ClubBadge club={team.club} />
          <div><strong>{team.team}</strong>{team.player && <span>{team.player}</span>}{team.club && <span>{team.club}</span>}</div>
            <span className="card-arrow" aria-hidden="true">›</span>
          </button>)}
        </div>
      </section>}
      {selectedTeam && <PlayerDetails team={selectedTeam} weeks={weeks} clubsByTeam={clubsByTeam} onClose={() => setSelectedTeam(null)} />}
      {view === 'matches' && <section id="matches" aria-labelledby="results-heading">
        <h2 id="results-heading">Résultats par journée</h2>
        {hasIssues && (
          <div className="notice">
            <p role="alert">Certains résultats n’ont pas pu être pris en compte. Consultez les messages par journée.</p>
            <button onClick={retry}>Réessayer</button>
          </div>
        )}
        {weeks.length
          ? weeksWithClubLogos.map((week) => <WeekResults key={week.id} week={week} />)
          : <p className="notice">Aucune journée publiée.</p>}
      </section>}
    </>
  )
}

function PlayerDetails({ team, weeks, clubsByTeam, onClose }) {
  const matches = weeks.flatMap((week) => week.matches
    .filter((match) => match.home === team.team || match.away === team.team)
    .map((match) => {
      const isHome = match.home === team.team
      const opponent = isHome ? match.away : match.home
      const ownGoals = isHome ? match.homeGoals : match.awayGoals
      const opponentGoals = isHome ? match.awayGoals : match.homeGoals
      const outcome = match.cancelled ? 'cancelled' : match.pending ? 'pending' : ownGoals > opponentGoals ? 'win' : ownGoals < opponentGoals ? 'loss' : 'draw'
      return { ...match, weekLabel: week.label, opponent, opponentClub: clubsByTeam.get(opponent), ownGoals, opponentGoals, outcome }
    }))

  return <div className="player-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="player-dialog" role="dialog" aria-modal="true" aria-labelledby="player-dialog-title">
      <button className="player-close" aria-label="Close player details" onClick={onClose}>×</button>
        <div className="player-profile">
        <PlayerPortrait player={team.player} team={team.team} url={team.portrait} />
        <ClubBadge club={team.club} />
        <div>
          <p className="club">Player profile</p>
          <h2 id="player-dialog-title">{team.player || team.team}</h2>
          <p>{team.team}{team.club ? ` · ${team.club}` : ''}</p>
        </div>
      </div>
      <h3>Season stats</h3>
      <div className="player-stats">
        {[
          ['Rank', team.rank], ['Played', team.played], ['Wins', team.wins], ['Draws', team.draws],
          ['Losses', team.losses], ['Points', team.points], ['Goals for', team.goalsFor],
          ['Goals against', team.goalsAgainst], ['Goal difference', team.difference > 0 ? `+${team.difference}` : team.difference],
        ].map(([label, value]) => <div className="player-stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <h3>Matches</h3>
      {matches.length ? <ul className="player-match-list">
        {matches.map((match) => <li className={`player-match ${match.outcome}`} key={`${match.id}-${match.weekLabel}`}>
          <span className="player-match-week">{match.weekLabel}</span>
          <span className="player-match-opponent"><ClubBadge club={match.opponentClub} />vs {match.opponent}</span>
          <strong>{match.cancelled ? 'Canceled' : match.pending ? 'Pending' : `${match.ownGoals} – ${match.opponentGoals}`}</strong>
          <span className="player-match-outcome">{match.outcome === 'pending' ? 'Upcoming' : match.outcome === 'cancelled' ? 'Canceled' : match.outcome}</span>
        </li>)}
      </ul> : <p className="notice">No matches recorded yet.</p>}
    </section>
  </div>
}

function App() {
  const [editions, setEditions] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('pli-theme') || 'light')
  const [route, setRoute] = useState(() => readRoute(window.location.hash, []))
  const pageTitle = viewLabels[route.view] || 'Matches'
  const activeEdition = editions?.find((edition) => edition.id === route.editionId) || editions?.at(-1)
  const navItems = views.map((view) => [view, viewLabels[view]])
  const closeSidebar = () => setSidebarOpen(false)

  useEffect(() => {
    const syncView = () => setRoute(readRoute(window.location.hash, editions || []))
    window.addEventListener('hashchange', syncView)
    return () => window.removeEventListener('hashchange', syncView)
  }, [editions])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('pli-theme', theme)
    const themeColor = document.querySelector('meta[name="theme-color"]')
    if (themeColor) themeColor.content = theme === 'dark' ? '#101820' : '#ffffff'
  }, [theme])

  const retry = () => {
    setEditions(null)
    setError('')
    setAttempt((count) => count + 1)
  }

  useEffect(() => {
    const controller = new AbortController()
    loadEditions(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setEditions(result)
          setRoute((current) => result.some((edition) => edition.id === current.editionId)
            ? current : readRoute(window.location.hash, result))
        }
      })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [attempt])

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <button className="menu-button" aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'} aria-controls="site-sidebar" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)}>
            <span /><span /><span />
          </button>
          <a className="brand" href="#top">Pli-d-Amine</a>
          <nav className="top-nav" aria-label="Main navigation">
            {navItems.map(([id, label]) => <a key={id} className={route.view === id ? 'active' : ''} href={routeHref(activeEdition?.id || route.editionId || 'edition-2', id)}>{label}</a>)}
          </nav>
          <button className="theme-toggle" onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} aria-pressed={theme === 'dark'}>
            <span aria-hidden="true">{theme === 'light' ? '☾' : '☀'}</span>
            <span className="theme-toggle-label">{theme === 'light' ? 'Dark mode' : 'Light mode'}</span>
          </button>
        </div>
      </header>
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close sidebar" onClick={closeSidebar} />}
      <aside id="site-sidebar" className={`sidebar${sidebarOpen ? ' is-open' : ''}`} aria-label="Sidebar navigation" aria-hidden={!sidebarOpen} inert={!sidebarOpen}>
        <div className="sidebar-heading"><span>Navigation</span><button aria-label="Close sidebar" onClick={closeSidebar}>×</button></div>
        {navItems.map(([id, label]) => <a key={id} className={route.view === id ? 'active' : ''} href={routeHref(activeEdition?.id || route.editionId || 'edition-2', id)} onClick={closeSidebar}>{label}</a>)}
      </aside>
      <main id="top">
      <header className="intro">
        <p className="tournament"><span aria-hidden="true" /> Tournoi eFootball</p>
        <h1>{pageTitle}</h1>
        <p className="tournament-name">Pli d’Amine · {activeEdition?.label || 'Editions'}</p>
      </header>
      {editions && <nav className="edition-nav" aria-label="Tournament editions">
        <span>Edition:</span>
        {editions.map((edition) => <a key={edition.id}
          className={activeEdition?.id === edition.id ? 'active' : ''}
          aria-current={activeEdition?.id === edition.id ? 'page' : undefined}
          href={routeHref(edition.id, route.view)}>{edition.label}</a>)}
      </nav>}
      {error ? (
        <section className="notice">
          <p role="alert">{error}</p>
          <button onClick={retry}>Réessayer</button>
        </section>
      ) : editions && activeEdition ? (
        <League key={activeEdition.id} data={activeEdition.data} retry={retry} edition={activeEdition} view={route.view} />
      ) : (
        <p role="status" className="notice">Chargement des journées et du classement…</p>
      )}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)
