import { useEffect, useState, useCallback, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import { MusicPlayer } from './utils/musicPlayer'
import Experience from './components/Experience'

export default function App() {
  const [data, setData] = useState(null)
  const [started, setStarted] = useState(false)
  const [playId, setPlayId] = useState(0)
  const [quoteReached, setQuoteReached] = useState(false)
  const [quoteHidden, setQuoteHidden] = useState(false)
  const [muted, setMuted] = useState(false)
  const musicRef = useRef(null)

  const handleStart = useCallback(() => {
    if (started) return
    setStarted(true)
    if (!musicRef.current) {
      musicRef.current = new MusicPlayer()
    }
    musicRef.current.start()
  }, [started])

  const replay = useCallback(() => {
    setQuoteReached(false)
    setPlayId((n) => n + 1)
  }, [])

  const handleQuoteShow = useCallback(() => {
    setQuoteReached(true)
  }, [])

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev
      if (musicRef.current) musicRef.current.setMuted(next)
      return next
    })
  }, [])

  useEffect(() => {
    let mounted = true
    Promise.all([loadFonts(), document.fonts ? document.fonts.ready : Promise.resolve()]).then(
      ([stacks]) => {
        if (!mounted) return
        const atlas = buildAtlas(languages, stacks)
        const small = Math.min(window.innerWidth, window.innerHeight) < 700
        const t0 = performance.now()
        const flower = buildFlower(atlas.entries, { density: small ? 0.85 : 1 })
        console.info(
          `[flower] ${flower.count} sentences · ${flower.languages} languages · ${(
            performance.now() - t0
          ).toFixed(0)} ms`
        )
        setData({ atlas, flower })
      }
    )

    const onKey = (e) => {
      if (e.key === 'r' || e.key === 'R') replay()
      if (e.key === 'm' || e.key === 'M') toggleMute()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      mounted = false
      window.removeEventListener('keydown', onKey)
      if (musicRef.current) musicRef.current.stop()
    }
  }, [replay, toggleMute])

  return (
    <>
      <div
        className={`intro-screen ${started ? 'hidden' : ''}`}
        onClick={handleStart}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleStart()}
      >
        <h1 className="intro-title">For Chinnu</h1>
        <button type="button" className="intro-btn">
          {data ? 'Tap to Bloom' : 'Preparing...'}
        </button>
        <p className="intro-hint">Sound on recommended</p>
      </div>

      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: 38, near: 0.05, far: 250, position: [3, 2, 4] }}
      >
        {data && started && (
          <Experience
            key={playId}
            atlas={data.atlas}
            flower={data.flower}
            playId={playId}
            onQuoteShow={handleQuoteShow}
          />
        )}
      </Canvas>

      <div className={`quote-overlay ${quoteReached && !quoteHidden ? 'visible' : ''}`}>
        <p className="quote-text">
          Beyond every reasonable doubt, in every language of the world, my verdict is always you, Chinnu.
        </p>
        <p className="quote-subtitle">ONE FLOWER, FOREVER</p>
      </div>

      {started && (
        <div className="controls-bar">
          <button type="button" className="ctrl-btn" onClick={toggleMute}>
            {muted ? 'Sound Off' : 'Sound On'}
          </button>
          <button type="button" className="ctrl-btn" onClick={replay}>
            Replay
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => setQuoteHidden((h) => !h)}
          >
            {quoteHidden ? 'Show Quote' : 'Hide Quote'}
          </button>
        </div>
      )}
    </>
  )
}
