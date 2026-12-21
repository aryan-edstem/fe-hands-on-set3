import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="page">
      <h1 className="page__title">Page not found</h1>
      <p>
        <Link to="/">Back to home</Link>
      </p>
    </section>
  )
}
