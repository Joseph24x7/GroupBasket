import { useState } from 'react'
import { ArrowRight, Camera, Check, ShieldCheck, Store, UserRound } from 'lucide-react'
import type { Action, View } from '../supabase/functions/basket/engine.ts'
import { money, time } from './client'
import { profileStats } from './workflow'
import './profile.css'

async function thumbnail(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5000000)
    throw Error('Choose a JPG, PNG or WebP under 5 MB.')
  const image = await createImageBitmap(file)
  try {
    const side = Math.min(image.width, image.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 120
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 120, 120)
    const data = canvas.toDataURL('image/webp', 0.73)
    return data.startsWith('data:image/webp;') && data.length <= 16500
      ? data
      : canvas.toDataURL('image/jpeg', 0.53)
  } finally {
    image.close()
  }
}
type Props = { v: View; run: (action: Action) => void; go: (page: string) => void; demo: boolean }
export function ProfilePage({ v, run, go, demo }: Props) {
  const { me, profile } = v
  const shop = v.shops.find((s) => s.id === me.id)
  const stats = profileStats(v)
  const [photo, setPhoto] = useState(profile?.photo || '')
  const [loading, start] = useState(false)
  const [error, warn] = useState('')
  const field = (label: string, name: string, value = '', max = 80, required = false) => (
    <label>
      {label}
      <input
        name={name}
        defaultValue={value}
        maxLength={max}
        required={required}
        type={name === 'phone' || name === 'contact' ? 'tel' : 'text'}
      />
    </label>
  )
  const history = v.orders.slice().sort((a, b) => b.when - a.when)
  return (
    <section className="wrap account-page">
      <div className="account-heading">
        <div className="eyebrow">{shop ? 'Shop workspace' : 'Parent workspace'}</div>
        <h1>{shop ? 'Shop profile' : 'My profile'}</h1>
      </div>
      <div className="account-grid">
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault()
            const data = Object.fromEntries(new FormData(e.currentTarget))
            if (
              shop &&
              me.verified &&
              (shop.name !== data.store ||
                shop.upi !== data.upi ||
                shop.area !== data.area ||
                data.name !== me.name) &&
              !confirm(
                'This change requires a new admin review. Selling will pause until approval. Continue?',
              )
            )
              return
            run({ ...data, type: 'profile', photo })
          }}
        >
          <div className="account-person">
            <div className="account-photo">
              {photo ? <img alt="" src={photo} /> : shop ? <Store /> : <UserRound />}
            </div>
            <div>
              <h2>{shop?.name || me.name}</h2>
              <div className="row">
                <label className="photo-button">
                  <Camera />
                  {loading ? 'Resizing…' : shop ? 'Change logo' : 'Change photo'}
                  <input
                    className="photo-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={loading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      warn('')
                      start(true)
                      try {
                        setPhoto(await thumbnail(file))
                      } catch {
                        warn('Choose a valid JPG, PNG or WebP image under 5 MB.')
                      } finally {
                        start(false)
                      }
                    }}
                  />
                </label>
                {photo && (
                  <button type="button" className="link" onClick={() => setPhoto('')}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
          {shop ? (
            <p className="hint">
              The logo and business details are visible to signed-in users after approval. Your personal
              mobile stays private.
            </p>
          ) : (
            <p className="hint">
              Your display name appears in new orders. Your photo, mobile and preferences stay private.
            </p>
          )}
          <div className="profile-fields">
            {field(shop ? 'Owner name' : 'Display name', 'name', me.name, 42, true)}
            {field('Personal mobile', 'phone', profile?.phone, 18)}
            {field('Locality', 'locality', profile?.locality)}
            {!shop && (
              <>
                {field('School', 'school', profile?.school)}
                {field('Default class or group', 'grade', profile?.grade, 45)}
              </>
            )}
          </div>
          {shop && (
            <>
              <h3>Business details</h3>
              <div className="profile-fields">
                {field('Shop name', 'store', shop.name, 80, true)}
                {field('Pickup area', 'area', shop.area, 80, true)}
                {field('Business mobile', 'contact', profile?.contact, 18)}
                {field('Opening hours', 'hours', profile?.hours, 90)}
              </div>
              {field('Full pickup address', 'address', profile?.address, 160)}
              {field('Merchant UPI ID', 'upi', shop.upi, 151, true)}
              <p className="hint">
                Changes to the owner name, shop name, pickup area or UPI ID require re-verification.
                Complete pending orders and refunds first.
              </p>
            </>
          )}
          <button disabled={loading}>
            <Check /> Save profile
          </button>
        </form>
        <div className="account-summary stack">
          <div className="profile-stats">
            <span>{shop ? 'Completed sales' : 'Saved on completed orders'}</span>
            <strong>{money(shop ? stats.sales : stats.saved)}</strong>
            <span>
              {stats.count} completed {stats.count === 1 ? 'order' : 'orders'} · {stats.kits} kits
            </span>
          </div>
          <section className="panel stack">
            <h3>
              <ShieldCheck />{' '}
              {me.verified ? 'Admin verified' : shop ? 'Awaiting admin review' : 'Parent account'}
            </h3>
            {demo ? (
              <p>Demo changes stay on this device. Use sample details.</p>
            ) : v.linked ? (
              <p>Verified email sign-in is connected.</p>
            ) : (
              <p>
                Using a private key. To switch, sign out and register your email. After verification,
                sign in and choose “I already have a GroupBasket key”.
              </p>
            )}
          </section>
          <section className="panel stack">
            <h3>Order history</h3>
            {!history.length && <p>Your baskets will appear here.</p>}
            {history.map((o) => (
              <button type="button" key={o.id} className="history-line" onClick={() => go(o.id)}>
                <span>
                  <b>{o.title}</b>
                  <small>
                    {time(o.when)} ·{' '}
                    {o.stage === 'done'
                      ? 'Completed'
                      : o.stage === 'cancelled'
                        ? 'Cancelled'
                        : 'In progress'}
                  </small>
                </span>
                <ArrowRight />
              </button>
            ))}
          </section>
        </div>
      </div>
    </section>
  )
}
