import { AppMarker } from './AppMarker.js';
import { Challenge } from './Challenge.js';
import { DayLog } from './DayLog.js';
import { Participant } from './Participant.js';
import { Person } from './Person.js';
import { Ruling } from './Ruling.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Challenge: Challenge;
  Participant: Participant;
  DayLog: DayLog;
  Ruling: Ruling;
};

export const schema = [Person, AppMarker, Challenge, Participant, DayLog, Ruling];
