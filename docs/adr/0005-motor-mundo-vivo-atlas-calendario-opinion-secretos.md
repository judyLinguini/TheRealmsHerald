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

### 2. Mapa Interactivo Local-First, Disputas Automáticas, Simbología Configurable y Jerarquía de Submapas (`src/modules/atlas/`, `src/core/world/polygonGeometry.ts`)
- **Atlas 100% opcional:** El registro de Reinos y Facciones puede realizarse al vuelo desde *Caras en la Multitud*, *La Voz del Pueblo* o *Crónicas del Tiempo* mediante `QuickRegisterWorldEntityModal` (`src/shared/ui/`), sin obligar a abrir el Atlas.
- Carga de mapas en formato JPG/PNG/WebP comprimidos localmente en IndexedDB (`ImageAssetService` + `validateSafeImageUrl`), con navegación escalada para mapas continentales (zoom `50%–400%`, arrastre fluido *pan*, rueda del mouse) y compensación inversa de zoom (`1 / zoom`) combinada con preferencias de usuario (`MapDisplaySettingsSchema`: escala de pines, escala de textos, opacidad de textos/fondos y opacidad de territorios) para lectura cómoda a cualquier nivel de acercamiento.
- **Simbología personalizable (`MapSymbolIconKeySchema` y `symbolOverrides`):** 10 tipos de puntos (capital, ciudad, villa, templo, fortaleza, ruina, puerto, hito, campamento, secreto DM) y catálogo de 20 íconos SVG vectoriales configurables globalmente por categoría o individualmente por pin.
- **Territorios en Disputa Automáticos (`polygonGeometry.ts`):** triangulación por *ear-clipping* + recorte de Sutherland-Hodgman en TypeScript puro para detectar e iluminar automáticamente la región de intersección cuando se superponen polígonos de dominios pertenecientes a reinos distintos.
- **Áreas en Conflicto:** bandera manual `inConflict` separada visualmente (trama carmesí) para frentes de guerra o escaramuzas activas.
- **Navegación multi-mapa en áreas y pines (`WorldMapLayer`):** tanto áreas territoriales como pines concretos (ej. ciudades, templos, fortalezas) pueden vincularse a un submapa hijo (`linkedMapId`) con *breadcrumbs* jerárquicos (`Continente › Reino › Región › Ciudad › Mazmorra`).
- Proyección a Segunda Pantalla filtrada mediante `buildPublicMapSummary()` (CWE-200: excluye `gmNotes`, pines marcados como `secret` y entidades con `isPublic === false`).

### 3. Motor de Calendario (Gregoriano / Harptos / Custom), Sesiones y Línea Temporal (`src/core/world/timelineEngine.ts`)
- Cambio explícito e inmediato entre **Gregoriano** (`365 días`, meses variables), **Forgotten Realms (Harptos)** (`360 días`, décadas de 10 días y festivales clásicos) y **Personalizado** en un modal de altura fija (evitando saltos visuales al cambiar pestañas).
- Configuración primaria flexible: días por semana, meses con días constantes o variables, festividades fijas, **estaciones configurables (4 por defecto)** con `weatherHint` preparadas para el módulo de Clima, y **eras históricas irregulares**.
- **Calendario interactivo de sesiones (`CampaignCalendarGrid`):** permite marcar visualmente qué días de campaña transcurrieron en cada sesión y conservar una bitácora estructurada (`TimelineSessionRecord`).
- Pines de hitos (`Suceso / Jugador / Mundo`) con trazabilidad de quién los recuerda, plazos futuros (*countdowns*) y sincronización bidireccional con *La Voz del Pueblo* y *La Voz del Conejo*.

### 4. Opinión Pública en 2 Ejes, Diagrama de Nolan Reutilizable y Calculadora Ágil (`src/core/world/publicOpinionEngine.ts`, `src/shared/ui/NolanDiagram.tsx`)
- Dos ejes independientes por Reino/Facción/Dominio: **Reputación (`-100..+100`)** y **Notoriedad (`0..100`)**.
- **Diagrama de Nolan SVG reutilizable (`src/shared/ui/NolanDiagram.tsx`):** rombo biyectivo interactivo en `src/shared/ui/` que representa la postura del grupo frente a los gobiernos y está desacoplado por props genéricas para reutilizarse directamente en el futuro módulo *Círculos de Poder* (relaciones entre Reinos).
- Márgenes y tramos (`OpinionTierBracket[]`) 100% personalizables por el DM (porcentaje de precios, modificadores de Persuasión, Intimidación, Engaño y actitud de guardias).
- Calculadora ágil en vivo de precios y CD efectiva de tiradas sociales con prueba rápida de `1d20` vía `DiceEngine` y registro bidireccional de incidentes en *Crónicas del Tiempo*.

### 5. Bóveda Confidencial de Secretos (`src/core/world/secretsEngine.ts`)
- Aislamiento estricto ISO/IEC 27001: `truthText` jamás se proyecta en Segunda Pantalla; solo se permite proyectar pistas individuales (`buildSafeClueProjectionText`).
- Bandeja de promoción en 1 clic desde notas privadas ya existentes en PNJs (`gmSecrets`) y PJs (`dmNotes`).
- Al marcar un secreto como revelado (`revealed_party` o `public_world`), se registra automáticamente un pin fechado en *Crónicas del Tiempo* y se emite `secret.revealed` en `TypedEventBus`.

## Consecuencias

- **Positivas:** Los 4 pilares de *The Realm's Herald* quedan activos, cohesionados mediante `src/core/`, `src/shared/ui/` y `EventBus`, manteniendo 100% funcionamiento offline y cero costo operativo en Cloudflare.
- **Trade-offs:** Las campañas creadas antes de Oleada 2 heredan el Atlas inicial sintético mediante defaults retrocompatibles en `CampaignSchema`, permitiendo ajustar o reemplazar reinos/facciones sin pérdida de datos y sin requerir abrir el Atlas.
