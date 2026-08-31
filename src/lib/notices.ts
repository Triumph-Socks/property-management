import { fmtDateLong, lkr } from "./money";

export type NoticeType = "termination" | "default";

export interface NoticeInput {
  type: NoticeType;
  tenantName: string;
  tenantNic: string;
  unitLabel: string;
  propertyAddress: string;
  leaseRef: string;
  leaseStart: string;
  leaseEnd: string;
  monthlyRentLkr: number;
  arrearsLkr?: number;
  arrearsPeriods?: string;
  servedOn: string;
  servedBy: string;
  serverAddress: string;
}

export interface NoticeLine {
  no: number;
  text: string;
}

export interface NoticeDoc {
  kind: NoticeType;
  title: string;
  subtitle: string;
  to: string[];
  lines: NoticeLine[];
  closing: string[];
}

export function generateNotice(i: NoticeInput): NoticeDoc {
  const served = fmtDateLong(i.servedOn);
  const end = fmtDateLong(i.leaseEnd);

  if (i.type === "termination") {
    return {
      kind: "termination",
      title: "NOTICE OF TERMINATION OF TENANCY",
      subtitle: "Thirty (30) days' notice — Lease Act No. 11 of 2023",
      to: [
        `To: ${i.tenantName} ${i.tenantNic ? `(NIC / Passport No. ${i.tenantNic})` : ""}`.trim(),
        `Currently occupying: ${i.unitLabel}, ${i.propertyAddress}`,
      ],
      lines: [
        { no: 1, text: `WHEREAS by the lease agreement bearing reference ${i.leaseRef}, duly attested before a Notary Public and on which stamp duty has been paid as required by law, the premises described as ${i.unitLabel}, ${i.propertyAddress} (hereinafter "the said premises") were let to you with effect from ${fmtDateLong(i.leaseStart)}.` },
        { no: 2, text: `AND WHEREAS the said lease is due to expire on ${end}, and the lessor does not intend to renew the tenancy on the existing terms.` },
        { no: 3, text: `YOU ARE HEREBY REQUIRED, in terms of the Lease Act No. 11 of 2023 and the covenants of the said lease, to quit and deliver up vacant possession of the said premises on or before ${end}, being not less than thirty (30) days from the date of service of this notice, namely ${served}.` },
        { no: 4, text: `On or before the date of vacation you are required to (a) yield up the premises in good and tenantable repair, fair wear and tear excepted; (b) settle all outstanding electricity (CEB), water (NWSDB) and condominium maintenance charges; and (c) surrender all keys and access cards to the lessor or the lessor's authorised agent.` },
        { no: 5, text: `The security deposit ("key money") held by the lessor shall be refunded within fourteen (14) days of vacation, less any lawful deductions for damage beyond fair wear and tear or unpaid utilities, with an itemised statement of deductions furnished to you.` },
        { no: 6, text: `TAKE NOTICE that should you fail to vacate as aforesaid, the lessor shall be entitled to institute proceedings for recovery of premises under the streamlined procedure of the Lease Act No. 11 of 2023, and to claim mesne profits and costs of suit.` },
      ],
      closing: [`Served by registered post / hand delivery on ${served}.`, `${i.servedBy}`, `Authorised Agent of the Lessor`, i.serverAddress],
    };
  }

  const arrears = i.arrearsLkr && i.arrearsLkr > 0 ? lkr(i.arrearsLkr) : "the outstanding sum particularised below";
  return {
    kind: "default",
    title: "NOTICE OF RENT DEFAULT AND DEMAND",
    subtitle: "Demand for payment within thirty (30) days — Lease Act No. 11 of 2023",
    to: [
      `To: ${i.tenantName} ${i.tenantNic ? `(NIC / Passport No. ${i.tenantNic})` : ""}`.trim(),
      `Currently occupying: ${i.unitLabel}, ${i.propertyAddress}`,
    ],
    lines: [
      { no: 1, text: `WHEREAS by the attested lease agreement ${i.leaseRef} dated ${fmtDateLong(i.leaseStart)}, you hold the premises ${i.unitLabel}, ${i.propertyAddress} at a monthly rent of ${lkr(i.monthlyRentLkr)}, payable in advance on or before the 5th day of each month.` },
      { no: 2, text: `AND WHEREAS you are in arrears of rent and/or utility charges amounting to ${arrears}${i.arrearsPeriods ? ` for the period(s) ${i.arrearsPeriods}` : ""}, which sum remains unpaid notwithstanding automated reminders dispatched by SMS.` },
      { no: 3, text: `YOU ARE HEREBY REQUIRED to pay the said arrears, together with any late payment penalty accrued in terms of the said lease, within thirty (30) days of the service of this notice, being served on ${served}.` },
      { no: 4, text: `Payment may be made by CEFT/SLIPS bank transfer to the lessor's nominated account or against an official receipt at the managing agent's office. A payment plan may be requested in writing within seven (7) days.` },
      { no: 5, text: `TAKE NOTICE that in default of such payment, the lessor shall, without further notice, be entitled to (a) set off the arrears against the security deposit held; and (b) institute proceedings for recovery of premises and arrears under the Lease Act No. 11 of 2023, in which event you shall be liable for costs of suit.` },
      { no: 6, text: `This notice is issued without prejudice to any other right or remedy available to the lessor at law or under the said lease.` },
    ],
    closing: [`Served by registered post / hand delivery on ${served}.`, `${i.servedBy}`, `Authorised Agent of the Lessor`, i.serverAddress],
  };
}

export function noticeToPlainText(doc: NoticeDoc): string {
  const head = [doc.title, doc.subtitle, "", ...doc.to, ""];
  const body = doc.lines.map((l) => `${l.no}. ${l.text}`);
  return [...head, ...body, "", ...doc.closing].join("\n");
}
