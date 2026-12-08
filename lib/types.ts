export type Role = 'admin' | 'approver' | 'viewer' | 'user'
export type LeaveStatus = 'pending' | 'approved' | 'declined' | 'cancelled'
export type NotificationType = 'leave_approved' | 'leave_declined' | 'leave_requested' | 'leave_cancelled'

export interface Department {
  id: string
  name: string
  created_at: string
}

export interface Profile {
  id: string
  email: string
  full_name: string
  avatar_url: string | null
  role: Role
  department_id: string | null
  manager_id: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  department?: Department
  manager?: Profile
}

export interface LeaveType {
  id: string
  name: string
  days_allowed: number
  color: string
  is_active: boolean
  created_at: string
}

export interface LeaveBalance {
  id: string
  user_id: string
  leave_type_id: string
  year: number
  total_days: number
  used_days: number
  leave_type?: LeaveType
}

export interface LeaveRequest {
  id: string
  user_id: string
  leave_type_id: string
  start_date: string
  end_date: string
  total_days: number
  reason: string | null
  status: LeaveStatus
  approver_id: string | null
  approver_note: string | null
  approved_at: string | null
  created_at: string
  updated_at: string
  user?: Profile
  leave_type?: LeaveType
  approver?: Profile
}

export interface PublicHoliday {
  id: string
  name: string
  date: string
  description: string | null
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  title: string
  message: string
  type: NotificationType
  is_read: boolean
  leave_request_id: string | null
  created_at: string
}

export interface DashboardStats {
  totalEmployees?: number
  onLeaveToday?: number
  pendingRequests?: number
  upcomingLeaves?: number
  myLeaveBalance?: LeaveBalance[]
  myUpcomingLeaves?: LeaveRequest[]
  teamOnLeave?: LeaveRequest[]
  recentRequests?: LeaveRequest[]
}
