import { DoctorRequestList } from '../../components/medical/DoctorRequestList'

/** Diagnostic: the doctor asks for specific body parts; the patient approves that scope */
export function DoctorDiagnostic() {
  return <DoctorRequestList purpose="diagnostic" />
}
