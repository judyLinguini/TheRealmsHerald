# ADR-0005: Motor de Mundo Vivo (Atlas Relacional, Mapa Interactivo, Calendario Custom, Opinión en 2 Ejes y Secretos DM)

- **Estado:** Aceptado
- **Fecha:** 2027-01-02
- **Autores:** Arquitectura de Software y Seguridad / Mancos&Dragons

## Contexto

Con las 6 herramientas iniciales de Oleada 1 operando en producción sobre Cloudflare, el pilar **Mundo Vivo** requería una columna vertebral unificada para conectar territorio, tiempo, reputación social y secretos confidenciales sin introducir acoplamiento directo entre módulos (`src/modules/A` nunca importa `src/modules/B`).

## Decisión

### 1. Jerarquía Relacional Estricta en el Atlas de Campaña (`src/core/world/worldAtlas.ts`)
- **Reinos (`WorldKingdom`)** registrados de forma explícita con color cartográfico, gobernante y capital.
- **Facciones (`WorldFaction`)** definidas como grupos con propósito específico y asociadas obligatoriamente al menos a **1 Reino** (`kingdomIds: min(1)`).
- **PNJs (`WorldNpcEntity`)** en *Caras en la Multitud* obligados a vincularse al menos a **1 Facción** (`factionIds`), derivando automáticamente su(s) Reino(s) para mantener integridad referencial en toda la suite (manteniendo migración retrocompatible para campañas ya guardadas en IndexedDB).

### 2. Mapa Interactivo Local-First (`src/modules/atlas/`)
- Carga de mapas en formato JPG/PNG/WebP comprimidos localmente en IndexedDB mediante `ImageAssetService` + `validateSafeImageUrl` (sin dependencias de CDN ni URLs inseguras).
- Coordenadas normalizadas (`0..100%`) independientes de resolución para **Pines de lugares** y **Polígonos de dominios de reino**, incluyendo **Territorios en disputa** con patrón rayado SVG y trazo discontinuo para fronteras difusas.
- Proyección a Segunda Pantalla filtrada mediante `buildPublicMapSummary()` (CWE-200: excluye `gmNotes`, pines marcados como `secret` y entidades con `isPublic === false`).

### 3. Motor de Calendario Custom y Línea Temporal (`src/core/world/timelineEngine.ts`)
- Configuración primaria flexible: días por semana, meses con días constantes o variables (calculando total de días/año), festividades fijas, **estaciones configurables (4 por defecto)** con fechas fijas de inicio y `weatherHint` preparadas para el futuro módulo de Clima, y **eras históricas irregulares** (`startYear` → `endYear | null`).
- Pines de hitos (`Suceso / Jugador / Mundo`) con trazabilidad de quién los recuerda, plazos futuros (*countdowns*) y sincronización bidireccional con *La Voz del Pueblo* y *La Voz del Conejo*.

### 4. Opinión Pública en 2 Ejes y Calculadora Ágil (`src/core/world/publicOpinionEngine.ts`)
- Dos ejes independientes por Reino/Facción/Dominio: **Reputación (`-100..+100`)** y **Notoriedad (`0..100`)**.
- Márgenes y tramos (`OpinionTierBracket[]`) 100% personalizables por el DM (porcentaje de precios, modificadores de Persuasión, Intimidación, Engaño y actitud de guardias).
- Calculadora ágil en vivo de precios y CD efectiva de tiradas sociales con prueba rápida de `1d20` vía `DiceEngine` y registro bidireccional de incidentes en *Crónicas del Tiempo*.

### 5. Bóveda Confidencial de Secretos (`src/core/world/secretsEngine.ts`)
- Aislamiento estricto ISO/IEC 27001: `truthText` jamás se proyecta en Segunda Pantalla; solo se permite proyectar pistas individuales (`buildSafeClueProjectionText`).
- Bandeja de promoción en 1 clic desde notas privadas ya existentes en PNJs (`gmSecrets`) y PJs (`dmNotes`).
- Al marcar un secreto como revelado (`revealed_party` o `public_world`), se registra automáticamente un pin fechado en *Crónicas del Tiempo* y se emite `secret.revealed` en `TypedEventBus`.

## Consecuencias

- **Positivas:** Los 4 pilares de *The Realm's Herald* quedan activos, cohesionados mediante `src/core/` y `EventBus`, manteniendo 100% funcionamiento offline y cero costo operativo en Cloudflare.
- **Trade-offs:** Las campañas creadas antes de Oleada 2 heredan el Atlas inicial sintético mediante defaults retrocompatibles en `CampaignSchema`, permitiendo ajustar o reemplazar reinos/facciones sin pérdida de datos.
