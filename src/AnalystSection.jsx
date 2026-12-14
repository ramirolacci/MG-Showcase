import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  isSupabaseEnabled,
  supabaseFetchSlides,
  supabaseSaveSlides,
  supabaseUploadImage,
} from './supabaseAnalyst';

const STORAGE_KEY = 'mg_analyst_slides_v1';

const COLOR_PRESETS = [
  { label: 'Rojo', value: '#ff4d4d' },
  { label: 'Ámbar', value: '#ffb020' },
  { label: 'Esmeralda', value: '#3dd6a5' },
  { label: 'Celeste', value: '#38bdf8' },
  { label: 'Violeta', value: '#b070ff' },
];

const DEFAULT_ANALYST_SLIDES = [
  {
    id: 'analyst-1',
    category: 'INFRAESTRUCTURA & SOPORTE',
    emoji: '🖥️',
    color: '#38bdf8',
    year: '2025 – 2026',
    badge: 'Continuidad Operativa 24/7',
    title: 'Gestión de Sistemas & Infraestructura',
    tagline: 'Soporte integral en planta, oficinas y sucursales',
    desc: 'Relevamiento técnico, mantenimiento preventivo, resolución de incidentes críticos y administración de equipamiento, redes y sistemas internos para garantizar la operación continua de Mi Gusto.',
    impactLabel: 'DISPONIBILIDAD OPERATIVA',
    impactMetric: '99.9%',
    impactSub: 'Resolución ágil de incidentes',
    impactText: 'Reducción de tiempos muertos en sucursales, planta de producción y eventos masivos.',
    images: [],
  },
  {
    id: 'analyst-2',
    category: 'PROCESOS & RELEVAMIENTO',
    emoji: '📊',
    color: '#3dd6a5',
    year: '2025 – 2026',
    badge: 'Análisis Funcional',
    title: 'Relevamiento & Optimización de Procesos',
    tagline: 'De necesidades operativas a soluciones concretas',
    desc: 'Trabajo directo con áreas de Producción, Calidad, Logística y Marketing para relevar cuellos de botella, documentar flujos de trabajo y definir requerimientos funcionales claros.',
    impactLabel: 'EFICIENCIA INTER-ÁREAS',
    impactMetric: '+10 áreas',
    impactSub: 'Acompañamiento continuo',
    impactText: 'Estandarización de circuitos operativos y traducción directa de requerimientos a tecnología.',
    images: [],
  },
];

export function createEmptyAnalystSlide() {
  return {
    id: `analyst-${Date.now()}`,
    category: 'ANALISTA DE SISTEMAS',
    emoji: '🧠',
    color: '#38bdf8',
    year: '2026',
    badge: 'Nueva Tarea',
    title: 'Título de la Diapositiva',
    tagline: 'Subtítulo o resumen corto',
    desc: 'Escribí acá la descripción de la tarea, relevamiento o mejora realizada...',
    impactLabel: 'IMPACTO & RESULTADOS',
    impactMetric: '+100%',
    impactSub: 'Resultado clave',
    impactText: 'Describí el impacto operativo o beneficio logrado.',
    images: [],
  };
}

export function loadAnalystSlides() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_ANALYST_SLIDES;
}

export async function fetchAnalystSlides() {
  const remote = await supabaseFetchSlides();
  if (remote) return remote;
  try {
    const res = await fetch('/analyst-slides.json', { cache: 'no-store' });
    if (res.ok) {
      const parsed = await res.json();
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore fetch errors
  }
  return loadAnalystSlides();
}

export function saveAnalystSlides(slides) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slides));
  } catch {
    // ignore quota errors
  }
  supabaseSaveSlides(slides);
  fetch('/api/analyst/slides', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(slides),
  }).catch(() => {});
}

export function AnalystSlideView({
  slide,
  index,
  total,
  isEditing,
  onToggleEdit,
  onUpdateSlide,
  onNewSlide,
  onDeleteSlide,
}) {
  const shots = slide.images || [];
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [zoomIndex, setZoomIndex] = useState(null);
  const [urlInput, setUrlInput] = useState('');

  useEffect(() => {
    setStep(0);
    setDirection(1);
    setZoomIndex(null);
  }, [slide.id]);

  useEffect(() => {
    if (shots.length <= 1 || isPaused || isEditing) return;
    const id = setInterval(() => {
      setDirection(1);
      setStep((s) => s + 1);
    }, 4500);
    return () => clearInterval(id);
  }, [shots.length, isPaused, isEditing]);

  const updateField = (key, val) => {
    onUpdateSlide({ ...slide, [key]: val });
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach(async (file) => {
      if (isSupabaseEnabled) {
        const publicUrl = await supabaseUploadImage(file);
        if (publicUrl) {
          onUpdateSlide((prev) => ({
            ...prev,
            images: [...(prev.images || []), publicUrl],
          }));
          return;
        }
      }
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result !== 'string') return;
        let imgUrl = reader.result;
        try {
          const res = await fetch('/api/analyst/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename: file.name, dataUrl: reader.result }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.url) imgUrl = data.url;
          }
        } catch {
          // fallback to dataUrl when running without dev server
        }
        onUpdateSlide((prev) => ({
          ...prev,
          images: [...(prev.images || []), imgUrl],
        }));
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    onUpdateSlide((prev) => ({
      ...prev,
      images: [...(prev.images || []), trimmed],
    }));
    setUrlInput('');
  };

  const removeImage = (idxToRemove) => {
    onUpdateSlide((prev) => ({
      ...prev,
      images: (prev.images || []).filter((_, i) => i !== idxToRemove),
    }));
  };

  const handleWheel = (e) => {
    if (shots.length <= 1) return;
    if (e.deltaY > 0) {
      setDirection(1);
      setStep((s) => s + 1);
    } else if (e.deltaY < 0) {
      setDirection(-1);
      setStep((s) => s - 1);
    }
  };

  const getSlotProps = (slot, paused) => {
    switch (slot) {
      case 'top':
        return {
          x: paused ? 32 : 24,
          y: paused ? -480 : -445,
          rotate: paused ? 5.5 : 4,
          scale: paused ? 0.88 : 0.84,
          opacity: paused ? 0.72 : 0.45,
          zIndex: 2,
        };
      case 'center':
        return {
          x: 8,
          y: 0,
          rotate: 1,
          scale: paused ? 1.02 : 1,
          opacity: 1,
          zIndex: 10,
        };
      case 'bottom':
        return {
          x: paused ? -8 : -4,
          y: paused ? 480 : 445,
          rotate: paused ? -3 : -2,
          scale: paused ? 0.88 : 0.84,
          opacity: paused ? 0.72 : 0.45,
          zIndex: 2,
        };
      default:
        return {};
    }
  };

  const visibleItems = useMemo(() => {
    if (shots.length === 0) return [];
    const makeItem = (shotIdx, virtualIdx, slot) => ({
      virtualIndex: virtualIdx,
      shotIndex: shotIdx,
      src: shots[shotIdx],
      slot,
    });
    if (shots.length === 1) return [makeItem(0, 0, 'center')];
    if (shots.length === 2) {
      const currIdx = ((step % 2) + 2) % 2;
      const otherIdx = (currIdx + 1) % 2;
      return [makeItem(currIdx, step, 'center'), makeItem(otherIdx, step + 1, 'bottom')];
    }
    const len = shots.length;
    const prevIdx = (((step - 1) % len) + len) % len;
    const currIdx = ((step % len) + len) % len;
    const nextIdx = (((step + 1) % len) + len) % len;
    return [
      makeItem(prevIdx, step - 1, 'top'),
      makeItem(currIdx, step, 'center'),
      makeItem(nextIdx, step + 1, 'bottom'),
    ];
  }, [shots, step]);

  const numStr = String(index + 1).padStart(2, '0');

  return (
    <section
      className={`slide project analyst-slide ${isEditing ? 'is-editing' : ''}`}
      style={{ '--c': slide.color || '#38bdf8' }}
    >
      <div className="num">{numStr}</div>

      {/* Floating Toolbar */}
      <div className="analyst-toolbar">
        <span className="analyst-role-pill">
          🧠 Analista · {index + 1}/{total}{isSupabaseEnabled ? ' · ☁️' : ''}
        </span>
        <button type="button" className="analyst-tool-btn" onClick={onNewSlide} title="Crear nueva diapositiva">
          ＋ Nueva
        </button>
        <button
          type="button"
          className={`analyst-tool-btn ${isEditing ? 'active-save' : ''}`}
          onClick={onToggleEdit}
          title={isEditing ? 'Terminar edición' : 'Editar directamente en la diapositiva'}
        >
          {isEditing ? '✅ Listo' : '✏️ Editar'}
        </button>
        {isEditing && (
          <div className="analyst-toolbar-colors" title="Color de acento">
            {COLOR_PRESETS.map((c) => (
              <button
                key={c.value}
                type="button"
                className={`color-dot-btn sm ${slide.color === c.value ? 'active' : ''}`}
                style={{ background: c.value }}
                onClick={() => updateField('color', c.value)}
                title={c.label}
              />
            ))}
          </div>
        )}
        {total > 1 && (
          <button
            type="button"
            className="analyst-tool-btn danger"
            onClick={onDeleteSlide}
            title="Eliminar esta diapositiva"
          >
            🗑️
          </button>
        )}
      </div>

      {/* Left Column: Inline Editable Info */}
      <motion.div
        className="info"
        initial={{ opacity: 0, x: -24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="proj-meta-row">
          {isEditing ? (
            <>
              <span className="cat-pill inline-edit-pill">
                <input
                  className="inline-input emoji-input"
                  value={slide.emoji || ''}
                  onChange={(e) => updateField('emoji', e.target.value)}
                  placeholder="🧠"
                  aria-label="Emoji"
                />
                <input
                  className="inline-input cat-input"
                  value={slide.category || ''}
                  onChange={(e) => updateField('category', e.target.value)}
                  placeholder="CATEGORÍA"
                  aria-label="Categoría"
                />
              </span>
              <input
                className="inline-input year-pill inline-year-input"
                value={slide.year || ''}
                onChange={(e) => updateField('year', e.target.value)}
                placeholder="2026"
                aria-label="Año"
              />
              <input
                className="inline-input duration-pill inline-badge-input"
                value={slide.badge || ''}
                onChange={(e) => updateField('badge', e.target.value)}
                placeholder="Etiqueta destacada"
                aria-label="Etiqueta destacada"
              />
            </>
          ) : (
            <>
              <span className="cat-pill">
                <span>{slide.emoji || '🧠'}</span> {slide.category || 'ANALISTA DE SISTEMAS'}
              </span>
              {slide.year && <span className="year-pill">{slide.year}</span>}
              {slide.badge && (
                <span className="duration-pill">
                  ⚡ <strong>{slide.badge}</strong>
                </span>
              )}
            </>
          )}
        </div>

        {isEditing ? (
          <input
            className="inline-input inline-h2"
            value={slide.title || ''}
            onChange={(e) => updateField('title', e.target.value)}
            placeholder="Título de la diapositiva..."
          />
        ) : (
          <h2>{slide.title}</h2>
        )}

        {isEditing ? (
          <input
            className="inline-input inline-tagline"
            value={slide.tagline || ''}
            onChange={(e) => updateField('tagline', e.target.value)}
            placeholder="Subtítulo o tagline..."
          />
        ) : (
          slide.tagline && <p className="tagline">{slide.tagline}</p>
        )}

        {isEditing ? (
          <textarea
            className="inline-input inline-desc"
            rows={4}
            value={slide.desc || ''}
            onChange={(e) => updateField('desc', e.target.value)}
            placeholder="Descripción detallada de la tarea..."
          />
        ) : (
          slide.desc && <p className="desc">{slide.desc}</p>
        )}

        {(isEditing || slide.impactText || slide.impactMetric) && (
          <div className="impact-box">
            <div className="impact-box-head">
              {isEditing ? (
                <>
                  <input
                    className="inline-input inline-impact-label"
                    value={slide.impactLabel || ''}
                    onChange={(e) => updateField('impactLabel', e.target.value)}
                    placeholder="IMPACTO & RESULTADOS"
                  />
                  <input
                    className="inline-input inline-impact-sub"
                    value={slide.impactSub || ''}
                    onChange={(e) => updateField('impactSub', e.target.value)}
                    placeholder="Etiqueta breve"
                  />
                </>
              ) : (
                <>
                  <span className="impact-head-label">
                    📈 {slide.impactLabel || 'IMPACTO & RESULTADOS'}:
                  </span>
                  {slide.impactSub && <span className="impact-sub-badge">{slide.impactSub}</span>}
                </>
              )}
            </div>
            <div className="impact-box-body">
              <div className="impact-text-col">
                {isEditing ? (
                  <>
                    <div className="impact-metric-row">
                      <input
                        className="inline-input inline-metric-pill"
                        value={slide.impactMetric || ''}
                        onChange={(e) => updateField('impactMetric', e.target.value)}
                        placeholder="Ej: 99.9%"
                      />
                    </div>
                    <input
                      className="inline-input inline-impact-desc"
                      value={slide.impactText || ''}
                      onChange={(e) => updateField('impactText', e.target.value)}
                      placeholder="Texto de impacto o resultado logrado..."
                    />
                  </>
                ) : (
                  <>
                    {slide.impactMetric && (
                      <div className="impact-metric-row">
                        <span className="impact-metric-pill">{slide.impactMetric}</span>
                      </div>
                    )}
                    {slide.impactText && <p className="impact-desc-text">{slide.impactText}</p>}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Right Column: Interactive 3D Stacked Gallery + Inline Photo Controls */}
      <motion.div
        className="visual project-deck-visual"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.12 }}
      >
        {isEditing ? (
          <div className="inline-photos-panel">
            <div className="inline-photos-top">
              <label className="analyst-upload-btn">
                📁 ＋ Subir fotos
                <input type="file" accept="image/*" multiple onChange={handleFileUpload} hidden />
              </label>
              <div className="inline-url-group">
                <input
                  type="text"
                  className="inline-url-input"
                  placeholder="O pegar URL / ruta (/shots/...)"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddUrl();
                    }
                  }}
                />
                <button type="button" className="analyst-tool-btn" onClick={handleAddUrl}>
                  ＋
                </button>
              </div>
            </div>

            {shots.length > 0 ? (
              <div className="inline-photos-grid">
                {shots.map((src, i) => (
                  <div key={i} className="inline-photo-card">
                    <img src={src} alt={`Foto ${i + 1}`} />
                    <span className="inline-photo-num">{i + 1}</span>
                    <button
                      type="button"
                      className="inline-photo-del"
                      onClick={() => removeImage(i)}
                      title="Quitar foto"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <label className="inline-photos-dropzone">
                <span className="dropzone-icon">🖼️</span>
                <strong>Subí tus fotos acá</strong>
                <span>Podés seleccionar varias imágenes a la vez</span>
                <input type="file" accept="image/*" multiple onChange={handleFileUpload} hidden />
              </label>
            )}
          </div>
        ) : shots.length > 0 ? (
          <div
            className="project-stack-wrapper"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onWheel={handleWheel}
          >
            <div className="project-stack-deck">
              <AnimatePresence initial={false}>
                {visibleItems.map((item) => (
                  <motion.div
                    key={item.virtualIndex}
                    className={`stack-card is-horizontal ${
                      item.slot === 'center'
                        ? 'card-layer-center'
                        : item.slot === 'top'
                        ? 'card-layer-top'
                        : 'card-layer-bottom'
                    }`}
                    initial={
                      direction > 0
                        ? { x: 36, y: -380, rotate: 6, scale: 0.72, opacity: 0 }
                        : { x: -14, y: 380, rotate: -4, scale: 0.72, opacity: 0 }
                    }
                    animate={getSlotProps(item.slot, isPaused)}
                    exit={
                      direction > 0
                        ? { x: -14, y: 380, rotate: -4, scale: 0.72, opacity: 0 }
                        : { x: 36, y: -380, rotate: 6, scale: 0.72, opacity: 0 }
                    }
                    whileHover={
                      item.slot !== 'center'
                        ? { scale: 0.88, opacity: 0.85, transition: { duration: 0.2 } }
                        : undefined
                    }
                    transition={{ type: 'spring', stiffness: 220, damping: 24, mass: 0.8 }}
                    onClick={() => {
                      if (item.slot === 'top') {
                        setDirection(1);
                        setStep((s) => s + 1);
                      } else if (item.slot === 'bottom') {
                        setDirection(-1);
                        setStep((s) => s - 1);
                      } else {
                        setZoomIndex(item.shotIndex);
                      }
                    }}
                    title={
                      item.slot === 'center'
                        ? 'Clic para pantalla completa'
                        : 'Clic para rotar al centro'
                    }
                  >
                    <img
                      className="hero-shot-stacked"
                      src={item.src}
                      alt={`${slide.title} - Imagen ${item.shotIndex + 1}`}
                    />
                    {item.slot !== 'center' && <div className="card-layer-sheen" />}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="analyst-empty-visual" onClick={onToggleEdit} title="Clic para editar y agregar fotos">
            <div className="orb">{slide.emoji || '🧠'}</div>
            <span className="analyst-add-photo-hint">＋ Clic para agregar fotos</span>
          </div>
        )}
      </motion.div>

      {/* Lightbox */}
      <AnimatePresence>
        {zoomIndex !== null && shots[zoomIndex] && (
          <motion.div
            className="lightbox-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomIndex(null)}
          >
            <button
              type="button"
              className="lightbox-close-btn"
              onClick={() => setZoomIndex(null)}
              aria-label="Cerrar"
            >
              ✕
            </button>
            <div className="lightbox-image-wrapper" onClick={(e) => e.stopPropagation()}>
              <img src={shots[zoomIndex]} alt={slide.title} className="lightbox-img" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
