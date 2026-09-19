'use client'

import { useEffect } from 'react'

type MetaEvent = 'Lead' | 'Contact'

function getCookie(name: string) {
  return document.cookie.split('; ').find((c) => c.startsWith(name + '='))?.split('=')[1]
}

// Envía el evento por el píxel (navegador) y por la API de conversiones (servidor)
// con el mismo event_id para que Meta no lo cuente dos veces.
export function trackMetaEvent(
  eventName: MetaEvent,
  params: Record<string, string> = {},
  user: { name?: string; phone?: string } = {}
) {
  if (typeof window === 'undefined') return
  const eventId = `${eventName}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  ;(window as any).fbq?.('track', eventName, params, { eventID: eventId })
  fetch('/api/meta-event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      eventName,
      eventId,
      url: window.location.href,
      fbp: getCookie('_fbp'),
      fbc: getCookie('_fbc'),
      ...user,
    }),
  }).catch(() => {})
}

export function MetaPixelEvents() {
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest('a')
      if (!target) return
      const href = target.getAttribute('href') || ''
      if (href.includes('wa.me') || href.includes('whatsapp')) {
        trackMetaEvent('Lead', {
          content_name: 'WhatsApp Click',
          content_category: 'Implantes Dentales',
        })
      }
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  return null
}
