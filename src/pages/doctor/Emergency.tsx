import { DoctorRequestList } from '../../components/medical/DoctorRequestList'

/** Emergency: full-body report, still approved by the patient, logged as critical */
export function DoctorEmergency() {
  return <DoctorRequestList purpose="emergency" />
}
