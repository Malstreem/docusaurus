/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {ReactNode} from 'react';
import {cleanup, renderHook} from '@testing-library/react';
import {Context} from '@docusaurus/core/src/client/docusaurusContext';
import {fromPartial} from '@total-typescript/shoehorn';
import {useTOCHighlight} from '../useTOCHighlight';

const config = {
  linkClassName: 'toc-link',
  linkActiveClassName: 'toc-link-active',
  minHeadingLevel: 2,
  maxHeadingLevel: 3,
};

const viewportHeight = 1000;
const pageHeight = 2000;
const maxScrollY = pageHeight - viewportHeight;

// Distance between the top of the page and each heading.
// At the bottom of the page, "history" and "see-also" are both in the top half
// of the viewport, and can't be scrolled any higher.
const headings = {intro: 100, history: 1200, 'see-also': 1400};

function setScrollY(scrollY: number) {
  vi.stubGlobal('scrollY', scrollY);
}

function scrollTo(scrollY: number) {
  setScrollY(scrollY);
  document.dispatchEvent(new Event('scroll'));
}

function setHash(hash: string) {
  window.history.replaceState(null, '', hash);
}

function renderPage() {
  document.body.innerHTML = `
    <nav class="theme-layout-navbar"></nav>
    ${Object.keys(headings)
      .map(
        (id) =>
          `<h2 class="anchor" id="${id}">${id}</h2><a class="toc-link" href="#${id}">${id}</a>`,
      )
      .join('')}
  `;
  Object.entries(headings).forEach(([id, offsetTop]) => {
    vi.spyOn(
      document.getElementById(id)!,
      'getBoundingClientRect',
    ).mockImplementation(
      () => new DOMRect(0, offsetTop - window.scrollY, 0, 40),
    );
  });

  renderHook(() => useTOCHighlight(config), {
    wrapper: ({children}: {children: ReactNode}) => (
      <Context
        value={fromPartial({
          siteConfig: {themeConfig: {navbar: {hideOnScroll: false}}},
        })}>
        {children}
      </Context>
    ),
  });
}

function getActiveLinks() {
  return Array.from(document.querySelectorAll('.toc-link-active')).map(
    (link) => link.textContent,
  );
}

describe('useTOCHighlight', () => {
  beforeEach(() => {
    vi.stubGlobal('innerHeight', viewportHeight);
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(
      pageHeight,
    );
    setHash('/');
    setScrollY(0);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('highlights the heading at the top of the viewport', () => {
    renderPage();
    expect(getActiveLinks()).toEqual(['intro']);
    scrollTo(maxScrollY);
    expect(getActiveLinks()).toEqual(['history']);
  });

  it('highlights the hash heading when it cannot be scrolled to the top', () => {
    renderPage();
    setHash('#see-also');
    scrollTo(maxScrollY);
    expect(getActiveLinks()).toEqual(['see-also']);
  });

  it('highlights the hash heading on page load', () => {
    setHash('#see-also');
    setScrollY(maxScrollY);
    renderPage();
    expect(getActiveLinks()).toEqual(['see-also']);
  });

  it('updates when the hash changes without scrolling', () => {
    renderPage();
    scrollTo(maxScrollY);
    setHash('#see-also');
    window.dispatchEvent(new Event('hashchange'));
    expect(getActiveLinks()).toEqual(['see-also']);
  });

  it('ignores the hash when not at the bottom of the page', () => {
    renderPage();
    setHash('#see-also');
    scrollTo(maxScrollY - 50);
    expect(getActiveLinks()).toEqual(['history']);
  });

  it('ignores the hash when its heading is not visible', () => {
    renderPage();
    setHash('#intro');
    scrollTo(maxScrollY);
    expect(getActiveLinks()).toEqual(['history']);
  });

  it('ignores a malformed hash', () => {
    renderPage();
    setHash('#50%');
    scrollTo(maxScrollY);
    expect(getActiveLinks()).toEqual(['history']);
  });
});
