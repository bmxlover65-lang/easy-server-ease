import React from 'react'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  customerName?: string
  planName?: string
  orderId?: string
  hostname?: string
  os?: string
  location?: string
  serverIp?: string
  sshPort?: string
  username?: string
  password?: string
  panel?: string
  loginUrl?: string
  notes?: string
}

const Email = ({
  customerName,
  planName = 'VPS Plan',
  orderId = '—',
  hostname,
  os,
  location,
  serverIp = '—',
  sshPort = '22',
  username = 'root',
  password = '—',
  panel,
  loginUrl,
  notes,
}: Props) => {
  const sshCommand = `ssh ${username}@${serverIp} -p ${sshPort}`
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Your HyperHost VPS is active — IP, SSH and root password inside</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>HyperHost</Text>
          <Heading style={h1}>Your VPS is ready 🚀</Heading>
          <Text style={p}>
            {customerName ? `Hi ${customerName},` : 'Hi,'} your order{' '}
            <strong>#{orderId}</strong> ({planName}) has been activated. Below are your server
            access details.
          </Text>

          <Section style={card}>
            <Text style={cardTitle}>Server Access</Text>
            <Row label="Server IP" value={serverIp} mono />
            <Row label="SSH Port" value={sshPort} mono />
            <Row label="Username" value={username} mono />
            <Row label="Root Password" value={password} mono />
            {hostname ? <Row label="Hostname" value={hostname} mono /> : null}
            {os ? <Row label="Operating System" value={os} /> : null}
            {location ? <Row label="Location" value={location} /> : null}
            {panel ? <Row label="Control Panel" value={panel} /> : null}
            {loginUrl ? <Row label="Login URL" value={loginUrl} mono /> : null}
          </Section>

          <Section style={codeBox}>
            <Text style={codeLabel}>Connect over SSH</Text>
            <Text style={code}>{sshCommand}</Text>
          </Section>

          <Text style={p}>
            {notes || 'Please change the root password right after your first login and keep this email secure.'}
          </Text>

          <Hr style={hr} />
          <Text style={small}>
            Need help? Reply to this email or contact HyperHost support on WhatsApp.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

const Row = ({ label, value, mono }: { label: string; value: string; mono?: boolean }) => (
  <Text style={row}>
    <span style={rowLabel}>{label}</span>
    <span style={mono ? rowValueMono : rowValue}>{value}</span>
  </Text>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) =>
    `Your ${d['planName'] ?? 'VPS'} is active — server access details`,
  displayName: 'VPS credentials delivery',
  previewData: {
    customerName: 'Rahul',
    planName: '8 GB VPS',
    orderId: 'A1B2C3D4',
    hostname: 'n8hs59wp.hyperhost.cloud',
    os: 'Ubuntu 24.04',
    location: 'Mumbai, India',
    serverIp: '103.21.58.42',
    sshPort: '22',
    username: 'root',
    password: 'Xk93-Qw7f-Lp2m',
    panel: 'SSH / Virtualizor',
  },
} satisfies TemplateEntry

const main: React.CSSProperties = {
  backgroundColor: '#ffffff',
  fontFamily: 'Segoe UI, Helvetica, Arial, sans-serif',
}
const container: React.CSSProperties = { padding: '28px 26px', maxWidth: '600px' }
const brand: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: 800,
  letterSpacing: '1.5px',
  textTransform: 'uppercase',
  color: '#1d4ed8',
  margin: '0 0 8px',
}
const h1: React.CSSProperties = { fontSize: '22px', color: '#0f172a', margin: '0 0 12px' }
const p: React.CSSProperties = { fontSize: '14px', lineHeight: '22px', color: '#334155' }
const card: React.CSSProperties = {
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '16px 18px',
  backgroundColor: '#f8fafc',
  margin: '18px 0',
}
const cardTitle: React.CSSProperties = {
  fontSize: '12px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '1px',
  color: '#64748b',
  margin: '0 0 10px',
}
const row: React.CSSProperties = { fontSize: '14px', margin: '6px 0', color: '#0f172a' }
const rowLabel: React.CSSProperties = { display: 'inline-block', width: '150px', color: '#64748b' }
const rowValue: React.CSSProperties = { fontWeight: 600 }
const rowValueMono: React.CSSProperties = {
  fontWeight: 700,
  fontFamily: 'Consolas, Menlo, monospace',
}
const codeBox: React.CSSProperties = {
  backgroundColor: '#0f172a',
  borderRadius: '12px',
  padding: '14px 16px',
  margin: '10px 0 18px',
}
const codeLabel: React.CSSProperties = {
  color: '#94a3b8',
  fontSize: '11px',
  textTransform: 'uppercase',
  letterSpacing: '1px',
  margin: '0 0 6px',
}
const code: React.CSSProperties = {
  color: '#e2e8f0',
  fontFamily: 'Consolas, Menlo, monospace',
  fontSize: '14px',
  margin: 0,
}
const hr: React.CSSProperties = { borderColor: '#e2e8f0', margin: '20px 0' }
const small: React.CSSProperties = { fontSize: '12px', color: '#64748b' }
