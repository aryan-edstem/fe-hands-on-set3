import { Link } from 'react-router-dom'
import { NAV_ITEMS } from '../navigation.ts'

export function HomePage() {
  return (
    <section className="page">
      <header className="page__header">
        <h1 className="page__title">Meeting room booking</h1>
        <p className="page__subtitle">See room schedules, book meetings and find a time that works for everyone.</p>
      </header>
      {NAV_ITEMS.length === 0 ? (
        <p className="empty-state">No pages yet.</p>
      ) : (
        <ul className="card-grid">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <Link to={item.to} className="card card--link">
                <h2 className="card__title">{item.label}</h2>
                <p className="card__text">{item.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
