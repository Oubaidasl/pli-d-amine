const logos = new Map([
  ['argentina', 'Argantine.png'],
  ['argentine', 'Argantine.png'],
  ['argintina', 'Argantine.png'],
  ['argantine', 'Argantine.png'],
  ['arsenal', 'Arsenal.png'],
  ['fc arsenal', 'Arsenal.png'],
  ['barcelona', 'Barcelona.png'],
  ['fc barcelona', 'Barcelona.png'],
  ['barca', 'Barcelona.png'],
  ['borussia dortmund', 'Dortmund.png'],
  ['dortmund', 'Dortmund.png'],
  ['ac milan', 'AC Milan.png'],
  ['milan', 'AC Milan.png'],
  ['inter miami', 'Inter Miami.png'],
  ['al ain', 'Al Ain.png'],
  ['al ainn', 'Al Ain.png'],
  ['thun rw', 'Thun.png'],
  ['thun', 'Thun.png'],
  ['palestine', 'Palestine.png'],
  ['فلسطين', 'Palestine.png'],
  ['paris saint germain', 'PSG.png'],
  ['psg', 'PSG.png'],
  ['botafogo', 'Botafogo.png'],
  ['brazil', 'Brazil.png'],
  ['england', 'Englend.png'],
  ['englend', 'Englend.png'],
  ['france', 'France.png'],
  ['germany', 'Germany.png'],
  ['inter milan', 'Internazional.png'],
  ['inter', 'Internazional.png'],
  ['internazionale', 'Internazional.png'],
  ['internazional', 'Internazional.png'],
  ['italy', 'Italy.png'],
  ['norway', 'Norway.png'],
  ['real madrid', 'Real Madrid.png'],
])

const normalize = (value) => String(value || '').normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase()

export function teamLogoUrl(club) {
  const file = logos.get(normalize(club))
  return file ? `${import.meta.env.BASE_URL}assets/teams/${encodeURIComponent(file)}` : null
}
