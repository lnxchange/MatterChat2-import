import React, { useEffect, useState } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'

// Consolidated Account Settings for AppShell (no legacy Navigation).
// This brings core profile + security controls into Main while preserving enterprise layout.
export default function AccountSettings() {
  const [loading, setLoading] = useState(false)
  const [fullName, setFullName] = useState('')
  const [bio, setBio] = useState('')
  const [email, setEmail] = useState('')
  const [twoFA, setTwoFA] = useState(false)
  const [newPassword, setNewPassword] = useState('')

  useEffect(() => {
    let cancel = false
    async function load() {
      setLoading(true)
      const {  { user } } = await supabase.auth.getUser()
      if (!cancel && user) {
        setEmail(user.email ?? '')
        // Example profile fields from a possible table; safe no-op if absent
        const { data } = await supabase.from('profiles').select('full_name,bio,twofa_enabled').eq('id', user.id).maybeSingle()
        if (!cancel && data) {
          setFullName(data.full_name ?? '')
          setBio(data.bio ?? '')
          setTwoFA(!!data.twofa_enabled)
        }
      }
      if (!cancel) setLoading(false)
    }
    load()
    return () => { cancel = true }
  }, [])

  async function saveProfile() {
    setLoading(true)
    const {  { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase.from('profiles').upsert({ id: user.id, full_name: fullName, bio, twofa_enabled: twoFA })
    }
    setLoading(false)
  }

  async function changePassword() {
    if (!newPassword) return
    setLoading(true)
    await supabase.auth.updateUser({ password: newPassword })
    setNewPassword('')
    setLoading(false)
  }

  return (
    <section className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="full_name">Full name</Label>
            <Input id="full_name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name" />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={email} disabled />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea id="bio" value={bio} onChange={e => setBio(e.target.value)} placeholder="Short professional bio" />
          </div>
          <div className="md:col-span-2 flex items-center gap-3">
            <Switch id="twofa" checked={twoFA} onCheckedChange={setTwoFA} />
            <Label htmlFor="twofa">Enable two‑factor (saved in profile; integrate provider later)</Label>
          </div>
          <div className="md:col-span-2">
            <Button onClick={saveProfile} disabled={loading}>Save profile</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="new_password">New password</Label>
            <Input id="new_password" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="••••••••" />
          </div>
          <div className="flex items-end">
            <Button onClick={changePassword} disabled={loading || !newPassword}>Change password</Button>
          </div>
          <div className="md:col-span-2 text-sm text-muted-foreground">
            Sessions and device management from Dev branch can be integrated here (SessionsPanel), and a security overview (SecurityOverview) can be mounted without affecting layout once copied.
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
