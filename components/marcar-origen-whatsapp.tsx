'use client'

import { useEffect } from 'react'

/**
 * Marca de origen para los botones de WhatsApp de la landing.
 *
 * El problema que resuelve: los 12 botones de WhatsApp de esta pagina apuntan a
 * wa.me/573181898143 sin ninguna marca, que es el MISMO numero al que llegan los
 * anuncios de Click-to-WhatsApp. Resultado: el chat que nace aqui entra mezclado
 * con todos los demas y, del lado del bot, aparece sin origen. Hoy no hay forma
 * de saber si la pauta que trae trafico a esta landing produce un solo paciente.
 *
 * Lo que hace: lee el parametro de campana que trae la URL (utm_content), lo
 * guarda por si el visitante navega dentro del sitio, y se lo pega como texto
 * prellenado a cada boton. El paciente abre WhatsApp con el mensaje ya escrito.
 * Asi un chat que empiece con 'vengo de la pagina web [lp-daniel]' se puede
 * contar y atribuir igual que cualquier anuncio.
 *
 * Tres detalles que lo hacen funcionar de verdad:
 *
 * 1. sessionStorage. El visitante entra con el UTM en la direccion, pero si
 *    navega a otra seccion el parametro se pierde y ese boton quedaria sin
 *    marcar. Guardarlo una vez cubre toda la visita.
 *
 * 2. MutationObserver. Next.js vuelve a dibujar partes de la pagina, y los
 *    botones de mas abajo aparecen al bajar. Marcar una sola vez al arrancar
 *    dejaria sin marcar casi todos.
 *
 * 3. window.open. El formulario de 'Enviar a WhatsApp' no es un enlace: arma la
 *    direccion desde React y la abre. Reescribir los <a> no lo alcanza.
 *
 * Es idempotente: pasar dos veces sobre el mismo boton no duplica la marca.
 */
export function MarcarOrigenWhatsApp() {
  useEffect(() => {
    const CLAVE = 'origen_campana'

    function leerOrigen(): string {
      try {
        const p = new URLSearchParams(window.location.search)
        const v = p.get('utm_content') || p.get('utm_campaign') || p.get('utm_source')
        if (v) {
          const corto = String(v).slice(0, 40)
          try {
            sessionStorage.setItem(CLAVE, corto)
          } catch {
            // modo privado: no se puede guardar, pero la visita actual si queda marcada
          }
          return corto
        }
        return sessionStorage.getItem(CLAVE) || ''
      } catch {
        return ''
      }
    }

    function textoCon(origen: string, base: string | null): string {
      const marca = '[' + origen + ']'
      if (base && base.indexOf(marca) !== -1) return base
      if (base) return base + ' ' + marca
      return 'Hola, vengo de la pagina web ' + marca
    }

    // Devuelve null cuando no hay nada que cambiar, para no tocar el enlace en vano.
    function marcarUrl(href: string, origen: string): string | null {
      try {
        const u = new URL(href, window.location.origin)
        const host = u.hostname.toLowerCase()
        const esWhatsApp =
          host === 'wa.me' ||
          host.endsWith('.wa.me') ||
          host === 'api.whatsapp.com' ||
          host.endsWith('.api.whatsapp.com')
        if (!esWhatsApp) return null
        const actual = u.searchParams.get('text')
        const nuevo = textoCon(origen, actual)
        if (nuevo === actual) return null
        u.searchParams.set('text', nuevo)
        return u.toString()
      } catch {
        return null
      }
    }

    function marcarEnlaces() {
      const origen = leerOrigen()
      if (!origen) return // visita sin campana: no se inventa un origen
      const enlaces = document.querySelectorAll<HTMLAnchorElement>(
        'a[href*="wa.me"], a[href*="api.whatsapp.com"]',
      )
      enlaces.forEach((a) => {
        const nuevo = marcarUrl(a.href, origen)
        if (nuevo) a.href = nuevo
      })
    }

    const abrirOriginal = window.open
    window.open = function (...args: Parameters<typeof window.open>) {
      const origen = leerOrigen()
      if (origen && typeof args[0] === 'string') {
        const nuevo = marcarUrl(args[0], origen)
        if (nuevo) args[0] = nuevo
      }
      return abrirOriginal.apply(window, args)
    }

    marcarEnlaces()

    let pendiente: ReturnType<typeof setTimeout>
    const observador = new MutationObserver(() => {
      clearTimeout(pendiente)
      pendiente = setTimeout(marcarEnlaces, 150)
    })
    observador.observe(document.body, { childList: true, subtree: true })

    return () => {
      observador.disconnect()
      clearTimeout(pendiente)
      window.open = abrirOriginal
    }
  }, [])

  return null
}
