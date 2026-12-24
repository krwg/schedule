import { describe, expect, it } from 'vitest'
import { pagesFromRepoUrl } from './config/pages'

describe('pagesFromRepoUrl', () => {
  it('derives project Pages paths from a repo URL', () => {
    expect(pagesFromRepoUrl('https://github.com/anna/personal-calendar')).toEqual({
      owner: 'anna',
      repo: 'personal-calendar',
      github: 'anna',
      repoUrl: 'https://github.com/anna/personal-calendar',
      siteUrl: 'https://anna.github.io/personal-calendar/',
      basePath: '/personal-calendar/',
    })
  })

  it('uses / for a user site repo', () => {
    expect(pagesFromRepoUrl('anna/anna.github.io')?.basePath).toBe('/')
    expect(pagesFromRepoUrl('anna/anna.github.io')?.siteUrl).toBe('https://anna.github.io/')
  })
})
