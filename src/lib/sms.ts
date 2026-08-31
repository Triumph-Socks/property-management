import type { SmsEntry, SmsKind } from "./types";
import { fmtDate, lkr, toMsisdn } from "./money";
import { AGENT_BANK } from "./calc";

export type SmsChannel = SmsEntry["channel"];

export function reminderBody(tenantName: string, unitLabel: string, amountLkr: number, dueOn: string): string {
  const first = tenantName.split(" ")[0];
  return `Ayubowan ${first}, your rent & utilities of ${lkr(amountLkr)} for ${unitLabel} ${
    new Date(dueOn).getTime() < Date.now() ? `was due on ${fmtDate(dueOn)} and is now overdue` : `is due on ${fmtDate(dueOn)}`
  }. Kindly settle via bank transfer to ${AGENT_BANK.bank} A/C ${AGENT_BANK.accountNo} or pay at the office. Daily penalty applies after grace. — LankaRent OS`;
}

export function receiptBody(receiptNo: string, unitLabel: string, periodLabel: string, amountLkr: number, method: string): string {
  return `Receipt ${receiptNo} — ${lkr(amountLkr)} received for ${unitLabel} (${periodLabel}) via ${method}. Thank you. — LankaRent OS`;
}

export function noticeBody(tenantName: string, unitLabel: string, endLabel: string): string {
  return `Notice: your lease for ${unitLabel} ends on ${endLabel}. Our officer will contact you regarding renewal or handover under the Lease Act No. 11 of 2023. — LankaRent OS`;
}

let smsSeq = 100;

export function makeSmsEntry(args: {
  channel: SmsChannel;
  kind: SmsKind;
  to: string;
  phone: string;
  body: string;
}): SmsEntry {
  smsSeq += 1;
  return {
    id: `sm-live-${Date.now()}-${smsSeq}`,
    at: new Date().toISOString(),
    channel: args.channel,
    kind: args.kind,
    to: args.to,
    msisdn: toMsisdn(args.phone),
    body: args.body,
    segments: Math.max(1, Math.ceil(args.body.length / 153)),
  };
}

/** Wire payload in the shape expected by the Dialog BizCRM / Mobitel bulk-SMS APIs. */
export function gatewayPayload(entry: SmsEntry): string {
  return JSON.stringify(
    {
      provider: entry.channel === "Dialog BizCRM" ? "dialog-bizcrm/v1/sms" : "mobitel-enterprise/v2/messages",
      senderId: "LNKRENT",
      msisdn: entry.msisdn,
      message: entry.body,
      unicode: false,
      segments: entry.segments,
      priority: entry.kind === "notice" ? "high" : "normal",
      callbackUrl: "https://api.lankarent.os/hooks/sms/dlr",
    },
    null,
    2,
  );
}
