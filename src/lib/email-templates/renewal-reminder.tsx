import React from 'react'
import {
  Body,
  Button,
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
  serverIp?: string
  hostname?: string
  /** Whole days left before the paid period ends (can be 0 = today). */
  daysLeft?: number
  renewalDate?: string
  amountInr?: number
  renewUrl?: string
}

const Email = ({
  customerName,
  planName = 'Your service',
  orderId = '—',
  serverIp,
  hostname,
  daysLeft = 7,
  renewalDate = '—',
  amountInr,
  renewUrl = 'https://www.hyperhostbe.com/services',
}: Props) => {
  const urgent = daysLeft <= 1
  const headline =
    daysLeft <= 0
      ? 'Your service expires today'
      : daysLeft === 1
        ? 'Your service expires tomorrow'
        : `Your service expires in ${daysLeft} days`

  return (
    <Html>
      <Head />
      <Preview>{`${headline} — renew ${planName} (#${orderId}) to avoid downtime`}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Text style={brand}>HyperHost</Text>
          <Heading style={h1}>{headline}</Heading>
          <Text style={p}>
            {customerName ? `Hi ${customerName},` : 'Hi,'} your {planName} renews on{' '}
            <strong>{renewalDate}</strong>. Renew before that date to keep your server running —
            after expiry the server is suspended and data can be lost.
          </Text>

          <Section style={card}>
            <Text style={row}><span style={rowLabel}>Order</span><span style={rowValueMono}>#{orderId}</span></Text>
            <Text style={row}><span style={rowLabel}>Plan</span><span style={rowValue}>{planName}</span></Text>
            {hostname && <Text style={row}><span style={rowLabel}>Server</span><span style={rowValueMono}>{hostname}</span></Text>}
            {serverIp && <Text style={row}><span style={rowLabel}>IP address</span><span style={rowValueMono}>{serverIp}</span></Text>}
            <Text style={row}><span style={rowLabel}>Renewal date</span><span style={rowValue}>{renewalDate}</span></Text>
            {typeof amountInr === 'number' && (
              <Text style={row}><span style={rowLabel}>Amount</span><span style={rowValue}>INR {amountInr.toLocaleString('en-IN')}</span></Text>
            )}
          </Section>

          <Button href={renewUrl} style={urgent ? buttonUrgent : button}>Renew now</Button>

          <Hr style={hr} />
          <Text style={small}>
            Already renewed? Ignore this reminder. Need help? Reply to this email or message us on
            WhatsApp at +91 90652 10128.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template: TemplateEntry = {
  component: Email,
  displayName: 'Service renewal reminder',
  subject: (d: Record<string, any>) => {
    const days = Number(d['daysLeft'] ?? 7)
    const label = days <= 0 ? 'expires today' : days === 1 ? 'expires tomorrow' : `expires in ${days} days`
    return `Renewal reminder: ${d['planName'] ?? 'your service'} ${label} (#${d['orderId'] ?? ''})`
  },
  previewData: {
    customerName: 'Rahul',
    planName: 'NVMe Cloud VPS 4C',
    orderId: '3F2A91C4',
    hostname: 'vps-3f2a91c4.hyperhostbe.com',
    serverIp: '185.2.49.181',
    daysLeft: 3,
    renewalDate: '5 October 2026',
    amountInr: 2629,
  },
}

const body: React.CSSProperties = { backgroundColor: '#f1f5f9', fontFamily: 'Segoe UI, Roboto, Helvetica, Arial, sans-serif' }
const container: React.CSSProperties = { backgroundColor: '#ffffff', borderRadius: '16px', margin: '24px auto', padding: '28px', maxWidth: '560px' }
const brand: React.CSSProperties = { color: '#1d4ed8', fontWeight: 800, letterSpacing: '1px', margin: 0 }
const h1: React.CSSProperties = { color: '#0f172a', fontSize: '22px', margin: '8px 0 12px' }
const p: React.CSSProperties = { color: '#334155', fontSize: '14px', lineHeight: '22px' }
const card: React.CSSProperties = { backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', margin: '18px 0' }
const row: React.CSSProperties = { fontSize: '14px', margin: '6px 0', color: '#0f172a' }
const rowLabel: React.CSSProperties = { display: 'inline-block', width: '140px', color: '#64748b' }
const rowValue: React.CSSProperties = { fontWeight: 600 }
const rowValueMono: React.CSSProperties = { fontWeight: 700, fontFamily: 'Consolas, Menlo, monospace' }
const button: React.CSSProperties = { backgroundColor: '#1d4ed8', borderRadius: '10px', color: '#ffffff', display: 'inline-block', fontSize: '14px', fontWeight: 700, padding: '12px 22px', textDecoration: 'none' }
const buttonUrgent: React.CSSProperties = { ...button, backgroundColor: '#dc2626' }
const hr: React.CSSProperties = { borderColor: '#e2e8f0', margin: '20px 0' }
const small: React.CSSProperties = { fontSize: '12px', color: '#64748b' }
