import type { RefObject } from 'react'

interface Props {
  modalRef: RefObject<HTMLElement | null>
  onClose: () => void
}

export function AboutReview({ modalRef, onClose }: Props) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section ref={modalRef} className="modal about-modal" role="dialog" aria-modal="true" aria-labelledby="about-title">
      <div className="modal-header"><div><div className="section-kicker">ABOUT REMEDYNOTES</div><h2 id="about-title">About &amp; Review</h2><p className="comparison-subtitle">A thoughtful workspace, with clear limits.</p></div><button className="icon-button" autoFocus aria-label="Close About & Review" onClick={onClose}>✕</button></div>
      <div className="modal-body">
        <section className="profile-section">
          <h3>AI-assisted organization, practitioner oversight</h3>
          <p>RemedyNotes combines AI-assisted case organization with practitioner oversight. Its tools help organize case details and explore illustrative repertory references; they do not make clinical decisions. Practitioner review informs the features and clinical workflow, not individual cases or patient records.</p>
        </section>
        <section className="reviewer-card" aria-labelledby="reviewer-name">
          <span className="review-badge">CLINICALLY REVIEWED</span>
          <div className="reviewer-initials" aria-hidden="true">SA</div>
          <div>
            <div className="section-kicker">CLINICAL REVIEWER</div>
            <h3 id="reviewer-name">Dr. Sayeed Ahmad</h3>
            <p className="reviewer-credentials">DHMS, MCom (1st Class First)</p>
          </div>
          <div className="reviewer-focus">
            <h4>Review focus</h4>
            <p>RemedyNotes features and clinical workflow, including how case information and repertory references are presented.</p>
          </div>
        </section>
        <div className="reference-box about-disclaimer">
          <strong>MEDICAL &amp; REPERTORY REFERENCE DISCLAIMER</strong>
          <p>The included repertory data and remedy associations are illustrative and are not independently validated clinical evidence. Homeopathy is not proven effective for any health condition. This workspace is for practitioner reference and study only; it is not medical advice, diagnosis, or treatment, and must not replace evidence-based care. Consult a qualified healthcare professional for health concerns.</p>
        </div>
      </div>
      <div className="modal-footer"><span>Practitioner reference and study only.</span><button className="button button-outline" onClick={onClose}>Close</button></div>
    </section>
  </div>
}
