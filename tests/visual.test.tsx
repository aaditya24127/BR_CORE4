// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { it, expect, afterEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Landing } from '../src/landing'
afterEach(cleanup)
it('routes visitors to signup or login without an anonymous demo shortcut', () => {
  render(
    <MemoryRouter>
      <Landing signed={false} />
    </MemoryRouter>,
  )
  expect(screen.getByText('Start New Project').getAttribute('href')).toBe('/signup')
  expect(screen.getByText('Log In').getAttribute('href')).toBe('/login')
  expect(screen.queryByText('Try Demo')).toBeNull()
  expect(screen.getByText('Start your own brief').getAttribute('href')).toBe('/signup')
  fireEvent.click(screen.getByLabelText('Toggle navigation'))
  expect(screen.getByRole('navigation').className).toContain('show')
})
