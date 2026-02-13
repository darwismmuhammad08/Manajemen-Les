
export interface Student {
  id: string;
  fullName: string;
  nickName: string;
  gradeLevel: string;
  studentPhone: string;
  parentName: string;
  parentPhone: string;
  groupId?: string;
}

export interface Group {
  id: string;
  name: string;
  day1: string;
  time1: string;
  day2: string;
  time2: string;
  notes: string;
}

export interface Assessment {
  id: string;
  date: string;
  groupId: string;
  sessionNum: string;
  topic: string;
  studentId: string;
  studentName: string;
  score: number;
  notes: string;
}

export enum TabType {
  DASHBOARD = 'dashboard',
  STUDENTS = 'students',
  GROUPS = 'groups',
  SCHEDULE = 'schedule',
  ASSESSMENT = 'assessment'
}

export interface Conflict {
  groupId: string;
  message: string;
}
