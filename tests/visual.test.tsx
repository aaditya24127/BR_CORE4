// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { it, expect, afterEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Landing } from '../src/landing'
afterEach(cleanup)
it('shows a navigable demo and signup path', () => {
  render(
    <MemoryRouter>
      <Landing signed={false} />
    </MemoryRouter>,
  )
  expect(screen.getByText('Start New Project').getAttribute('href')).toBe('/signup')
  expect(screen.getAllByText('Try Demo')[0].getAttribute('href')).toBe('/demo')
  fireEvent.click(screen.getByLabelText('Toggle navigation'))
  expect(screen.getByRole('navigation').className).toContain('show')
})
