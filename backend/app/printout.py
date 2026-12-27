"""Local rendering only. Never send a record or verification code to another service."""

from io import BytesIO
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo

import qrcode
from fastapi import HTTPException
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Table


def qr(url):
    out = BytesIO()
    qrcode.make(url, box_size=8, border=4).save(out, format="PNG")
    return out.getvalue()


def pdf(item, image):
    out = BytesIO()
    doc = SimpleDocTemplate(
        out,
        leftMargin=44,
        rightMargin=44,
        topMargin=78,
        bottomMargin=58,
        title="CareNexus AI | Demonstration",
    )
    body = []

    def add(value, bold=False, size=11):
        # Standard PDF fonts cannot safely represent all scripts. Fail closed.
        try:
            value.encode("cp1252")
        except UnicodeEncodeError:
            raise HTTPException(422) from None
        body.append(
            Paragraph(
                escape(value).replace("\n", "<br/>"),
                ParagraphStyle(
                    "line",
                    fontName="Helvetica-Bold" if bold else "Helvetica",
                    fontSize=size,
                    leading=size + 5,
                    textColor="#0f766e" if bold else "#123c36",
                    spaceAfter=7,
                    spaceBefore=6 if bold else 0,
                    keepWithNext=bold,
                ),
            )
        )

    def frame(canvas, doc):
        canvas.setFillColorRGB(0.07, 0.24, 0.21)
        canvas.rect(0, doc.pagesize[1] - 56, doc.pagesize[0], 56, fill=1, stroke=0)
        canvas.setFillColorRGB(1, 1, 1)
        canvas.setFont("Helvetica-Bold", 15)
        canvas.drawString(50, doc.pagesize[1] - 35, "CareNexus AI   +")
        canvas.setFont("Helvetica-Bold", 11)
        canvas.drawRightString(
            doc.pagesize[0] - 50,
            doc.pagesize[1] - 34,
            "SYNTHETIC DEMO   /   " + item.status.upper(),
        )
        canvas.setFillColorRGB(0.07, 0.24, 0.21)
        canvas.setFont("Helvetica", 9)
        canvas.drawString(50, 32, "Demo only. No clinical use, legal signature or license check.")
        canvas.drawRightString(doc.pagesize[0] - 50, 32, f"Page {doc.page}")

    c = item.content
    add("Digital prescription" if c.medicines else "Consultation record", True, 21)
    add(f"Reference {item.release}   /   Revision {item.revision}")
    add(f"Patient   {item.patient}", True, 13)
    add(f"Synthetic provider   {item.doctor}   /   {item.clinic}")
    add(
        "Consultation   "
        + item.date.astimezone(ZoneInfo("Asia/Kolkata")).strftime("%d %b %Y, %H:%M IST")
    )
    if item.reason:
        add("Revoked   " + item.reason.replace("_", " "))
    for i, m in enumerate(c.medicines, 1):
        add(f"{i:02}    {m.name}   /   {m.strength}", True, 14)
        add(f"Dose   {m.dosage}   /   Route   {m.route}")
        add(f"{m.frequency} per day at {', '.join(m.times)} IST   /   {m.days} days")
        add(f"{m.start} through {m.end} inclusive")
        add(m.instructions)
    for key in ("treatment", "precautions", "follow_up", "symptoms", "assessment", "notes"):
        value = getattr(c, key)
        if value:
            add(key.replace("_", " ").title(), True)
            add(value)
    body.append(
        Table(
            [
                [
                    Image(BytesIO(image), 98, 98),
                    Paragraph("Scan for current version status. Printed status is a snapshot."),
                ]
            ],
            colWidths=[115, 330],
            style=[("VALIGN", (0, 0), (-1, -1), "MIDDLE")],
        )
    )
    doc.build(body, onFirstPage=frame, onLaterPages=frame)
    return out.getvalue()
