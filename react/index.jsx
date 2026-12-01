import { StrictMode, useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { Vindral } from "@vindral/web-sdk"
import { registerComponents } from "@vindral/web-sdk/player"

// Registers <vindral-player> and the other web components. For JSX typings in
// TypeScript, add: import type {} from "@vindral/web-sdk/react"
registerComponents()

const url = "https://lb.cdn.vindral.com"
const channelGroupId = "vindral_demo_pk_932730be-db0c-46a0-a592-cfce7bdc5a43"
const channels = [
  { id: "vindral_demo1_ci_099ee1fa-80f3-455e-aa23-3d184e93e04f", name: "Demo 1" },
  { id: "vindral_demo2_ci_dbd1ca98-4e05-4a36-8215-0e8bca295ed2", name: "Demo 2" },
  { id: "vindral_demo3_ci_e922b823-3746-481d-bdde-57f356989f71", name: "Demo 3" },
]

// The core SDK in a component of your own: React renders the UI and Vindral
// renders the video into the container element.
function CorePlayer({ channelId, onRetry }) {
  const containerRef = useRef(null)
  const vindralRef = useRef(null)
  // The channel to start on, later changes are applied in the effect below
  const initialChannelId = useRef(channelId)
  const [playbackState, setPlaybackState] = useState("buffering")
  const [needsUserInput, setNeedsUserInput] = useState(false)
  const [fatalError, setFatalError] = useState(null)

  // Creates the instance, and unloads it again in the cleanup
  useEffect(() => {
    const vindral = new Vindral({
      url,
      channelId: initialChannelId.current,
      // Needed to switch channel on a running instance
      channelGroupId,
      // The minimum and initial buffer time, in milliseconds
      minBufferTime: 1000,
    })
    vindralRef.current = vindral

    // The browser needs a click before it lets audio, or sometimes video, play
    const onNeedsUserInput = () => setNeedsUserInput(true)
    // A fatal error unloads the instance, which can't be used after that.
    // See the retry in App.
    const onError = (error) => {
      if (!error.isFatal()) return
      vindralRef.current = null
      setFatalError(error.message)
    }

    vindral.on("playback state", setPlaybackState)
    vindral.on("needs user input", onNeedsUserInput)
    vindral.on("error", onError)
    vindral.attach(containerRef.current)
    vindral.play()

    return () => {
      vindral.off("playback state", setPlaybackState)
      vindral.off("needs user input", onNeedsUserInput)
      vindral.off("error", onError)
      // Disconnects and stops background timers, which would otherwise leak
      vindral.unload()
    }
  }, [])

  // Switch channel on the running instance instead of creating a new one
  useEffect(() => {
    if (vindralRef.current) vindralRef.current.channelId = channelId
  }, [channelId])

  const activateAudio = () => {
    setNeedsUserInput(false)
    vindralRef.current?.play()
  }

  return (
    <>
      <div className="playback-state">{playbackState}</div>
      <div className="vindral-area">
        {/* Vindral owns the children of this element, keep React out of it */}
        <div ref={containerRef} className="vindral-container" />
        {needsUserInput && !fatalError && (
          <button className="activate-audio" onClick={activateAudio}>
            Activate audio
          </button>
        )}
        {fatalError && (
          <div className="fatal-error">
            <p>{fatalError}</p>
            <button onClick={onRetry}>Retry</button>
          </div>
        )}
      </div>
    </>
  )
}

// The Vindral Player web component in JSX. The element creates and unloads its
// own instance and follows attribute changes such as channel-id.
function WebComponentPlayer({ channelId, onChannelChange }) {
  const playerRef = useRef(null)
  const [instance, setInstance] = useState()
  const [playbackState, setPlaybackState] = useState("buffering")

  // The element has usually created its instance before this effect runs,
  // and it fires the event whenever it creates a new one.
  useEffect(() => {
    const player = playerRef.current
    const onInstanceReady = () => setInstance(player.instance)

    onInstanceReady()
    player.addEventListener("vindral-instance-ready", onInstanceReady)

    return () => player.removeEventListener("vindral-instance-ready", onInstanceReady)
  }, [])

  // The element has no events for these, they come from its instance
  useEffect(() => {
    if (!instance) return
    // Viewers can also switch channel in the player's own channel grid
    const onChannelSwitch = (event) => onChannelChange(event.channelId)

    instance.on("playback state", setPlaybackState)
    instance.on("channel switch", onChannelSwitch)

    return () => {
      instance.off("playback state", setPlaybackState)
      instance.off("channel switch", onChannelSwitch)
    }
  }, [instance, onChannelChange])

  return (
    <>
      <div className="playback-state">{playbackState}</div>
      <vindral-player
        ref={playerRef}
        url={url}
        channel-id={channelId}
        channel-group-id={channelGroupId}
        min-buffer-time="1000"
      />
    </>
  )
}

function App() {
  const [channelId, setChannelId] = useState(channels[0].id)
  // A new key remounts CorePlayer, which gives it a new Vindral instance
  const [attempt, setAttempt] = useState(0)
  // Unmounting the players unloads both instances
  const [mounted, setMounted] = useState(true)

  return (
    <>
      <label htmlFor="channel">Channel</label>
      <select id="channel" value={channelId} onChange={(event) => setChannelId(event.target.value)}>
        {channels.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>

      {mounted && (
        <div className="players">
          <section>
            <h3>Core SDK</h3>
            <CorePlayer key={attempt} channelId={channelId} onRetry={() => setAttempt(attempt + 1)} />
          </section>
          <section>
            <h3>Vindral Player web component</h3>
            <WebComponentPlayer channelId={channelId} onChannelChange={setChannelId} />
          </section>
        </div>
      )}

      <button className="button-outline" onClick={() => setMounted(!mounted)}>
        {mounted ? "Unmount players" : "Mount players"}
      </button>
    </>
  )
}

createRoot(document.querySelector("#root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
