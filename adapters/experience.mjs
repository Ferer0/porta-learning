import { randomUUID, createHmac, randomBytes } from '../runtime.mjs';
import { DatabaseSync } from '../runtime.mjs';
import { makeContribution, toKnowledge } from '../contributions.mjs';
import { validTopic } from '../topics.mjs'
import { gapSummary, gapChange, gapRetention, gapTopic } from '../experience-data.mjs'

function fromRow({ id, createdAt, dept, title, step1, step2, step3, criteria, status, insight, interview, gap }) {
  return { id, createdAt, dept, title, steps: [step1, step2, step3], check: criteria, status,
    ...(insight?{insight}:{}), ...(interview?{interview:JSON.parse(interview)}:{}), ...(gap?{gap}:{}) };
}

export function createExperience({ filename = ':memory:', company='demo' } = {}) {
  const db = new DatabaseSync(filename,{timeout:1500});
  try {
    db.exec('CREATE TABLE IF NOT EXISTS portal_owner (key INTEGER PRIMARY KEY CHECK(key=1),company TEXT NOT NULL) STRICT')
    db.prepare('INSERT OR IGNORE INTO portal_owner VALUES (1,?)').run(company)
    if(db.prepare('SELECT company FROM portal_owner').get().company!==company)throw Error('DATABASE_COMPANY')
    db.exec(`
      CREATE TABLE IF NOT EXISTS contributions (
        id TEXT PRIMARY KEY,
        createdAt INTEGER NOT NULL,
        dept TEXT NOT NULL,
        title TEXT NOT NULL,
        step1 TEXT NOT NULL,
        step2 TEXT NOT NULL,
        step3 TEXT NOT NULL,
        criteria TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'revoked'))
      ) STRICT;
      CREATE INDEX IF NOT EXISTS contributions_by_dept ON contributions(dept, createdAt);
      CREATE INDEX IF NOT EXISTS contributions_published ON contributions(dept, createdAt) WHERE status = 'published';
    `);
    // Сохраняем существующие памятки версии 0.5.
    if(!db.prepare("PRAGMA table_info(contributions)").all().some(col=>col.name==='insight'))
      db.exec('ALTER TABLE contributions ADD COLUMN insight TEXT')
    if(!db.prepare("PRAGMA table_info(contributions)").all().some(col=>col.name==='owner'))
      db.exec('ALTER TABLE contributions ADD COLUMN owner TEXT')
    for(const column of ['interview','gap']){
      if(!db.prepare("PRAGMA table_info(contributions)").all().some(col=>col.name===column))
        db.exec('ALTER TABLE contributions ADD COLUMN '+column+' TEXT')
    }
    db.exec(`CREATE TABLE IF NOT EXISTS trends (
      dept TEXT NOT NULL, topic TEXT NOT NULL, day INTEGER NOT NULL, total INTEGER NOT NULL,
      PRIMARY KEY(dept,topic,day)
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS open_idea ON contributions(dept,insight)
      WHERE insight IS NOT NULL AND insight!='manual' AND status!='revoked';
    CREATE UNIQUE INDEX IF NOT EXISTS active_solution ON contributions(dept,gap)
      WHERE gap IS NOT NULL AND status!='revoked';
    CREATE TABLE IF NOT EXISTS gap_salt (
      id INTEGER PRIMARY KEY CHECK(id=1), salt BLOB NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS gap_reports (
      dept TEXT NOT NULL, code TEXT NOT NULL, actor TEXT NOT NULL, seen INTEGER NOT NULL,
      source TEXT NOT NULL, edition TEXT, response TEXT, PRIMARY KEY(dept,code,actor)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS gap_expiry ON gap_reports(seen);
    CREATE TABLE IF NOT EXISTS gap_assignments (
      dept TEXT NOT NULL, code TEXT NOT NULL, owner TEXT NOT NULL, PRIMARY KEY(dept,code)
    ) STRICT`)
    const insert = db.prepare(`INSERT INTO contributions
      (id, createdAt, dept, title, step1, step2, step3, criteria, insight, owner, interview, gap, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`);
    const inc=db.prepare(`INSERT INTO trends VALUES (?, ?, ?, 1)
      ON CONFLICT(dept,topic,day) DO UPDATE SET total=MIN(total+1, 100000)`)
    const expire=db.prepare('DELETE FROM trends WHERE day < ?')
    const tally=db.prepare('SELECT topic,SUM(total) AS n FROM trends WHERE dept=? AND day>=? GROUP BY topic HAVING SUM(total)>=3')
    const day=()=>Math.floor(Date.now()/86400000)
    const recentSql = `SELECT rowid AS seq, * FROM contributions
      WHERE dept = :dept ORDER BY createdAt DESC, rowid DESC LIMIT 100`;
    // Новые заявки не вытесняют проверенные советы из поиска и списка новичка.
    const publishedSql = `SELECT rowid AS seq, * FROM contributions
      WHERE dept = :dept AND status = 'published' ORDER BY createdAt DESC, rowid DESC LIMIT 100`;
    const recent = db.prepare(recentSql);
    const published = db.prepare(publishedSql);
    // У эксперта остаётся возможность отозвать любой совет из текущего поиска.
    const forReview = db.prepare(`WITH recent AS (${recentSql}), active AS (${publishedSql})
      SELECT * FROM recent UNION SELECT * FROM active ORDER BY createdAt DESC, seq DESC`);
    function list(query, dept) {
      if (typeof dept !== 'string' || !/^[a-z-]{2,40}$/.test(dept)) throw new TypeError('INVALID_DEPARTMENT');
      return query.all({ ':dept': dept }).map(fromRow);
    }
    // Условие перехода и смена статуса выполняются атомарно даже для двух окон.
    const update = db.prepare(`UPDATE contributions SET status = ? WHERE dept = ? AND id = ?
      AND (? IS NULL OR owner<>?) AND (status = 'pending' OR (status = 'published' AND ? = 'revoked')) RETURNING *`);

    // Метка участника различается для каждой темы. В сводке нет ни этой
    // метки, ни вопроса, ни ссылки на обращение к эксперту.
    db.prepare('INSERT OR IGNORE INTO gap_salt VALUES (1,?)').run(randomBytes(32))
    const salt=db.prepare('SELECT salt FROM gap_salt WHERE id=1').get().salt
    const actorFor=who=>code=>createHmac('sha256',salt)
      .update(JSON.stringify([company,who.dept,code,who.owner])).digest('hex')
    const reports=db.prepare('SELECT * FROM gap_reports WHERE dept=? AND seen>=?')
    const staff=db.prepare('SELECT * FROM gap_assignments WHERE dept=?')
    const solutions=db.prepare("SELECT * FROM contributions WHERE dept=? AND gap IS NOT NULL AND status!='revoked'")
    const submitGap=db.prepare(`INSERT INTO gap_reports VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(dept,code,actor) DO UPDATE SET seen=excluded.seen,source=excluded.source,
        edition=excluded.edition,response=excluded.response`)
    const vote=db.prepare('UPDATE gap_reports SET edition=?,response=? WHERE dept=? AND code=? AND actor=?')
    const claim=db.prepare('INSERT INTO gap_assignments VALUES (?,?,?)')
    const unassign=db.prepare('DELETE FROM gap_assignments WHERE dept=? AND code=?')
    const expireReports=db.prepare('DELETE FROM gap_reports WHERE seen<?')
    const purgeReports=()=>expireReports.run(Date.now()-gapRetention)
    purgeReports()
    const cleanup=setInterval(purgeReports,3600000)
    cleanup.unref?.()
    function gaps(who,now=Date.now()) {
      if(!who.owner || who.company!==company)throw Error('PILOT_DENIED')
      const {dept}=who
      const signals=reports.all(dept,now-gapRetention)
      const assignments=staff.all(dept)
      if(!signals.length && !assignments.length)return []
      const records=solutions.all(dept).map(fromRow)
      return gapSummary({dept,actor:actorFor(who),expert:who.expert,signals,assignments,
        records,cards:records.some(r=>r.status==='published')?toKnowledge(list(published,dept),dept):[],now})
    }
    function locked(fn) {
      db.exec('BEGIN IMMEDIATE')
      try{
        const result=fn()
        db.exec('COMMIT')
        return result
      }catch(error){db.exec('ROLLBACK');throw error}
    }

    return {
      gaps,
      changeGap(who,data) {
        return locked(()=>{
          if(!gapTopic(data.code))throw new TypeError('INVALID_GAP')
          const now=Date.now(), {dept}=who, code=data.code
          const actor=actorFor(who)(code)
          const rows=gaps(who,now)
          const publication=solutions.all(dept).find(r=>r.gap===code && r.status==='published')?.id
          const change=gapChange({dept,actor,expert:who.expert,rows,data,publication,now})
          if(change.signal)submitGap.run(dept,code,actor,now,data.source,change.signal.edition,change.signal.response)
          if(change.vote)vote.run(data.edition,data.response,dept,code,actor)
          if(change.take)claim.run(dept,code,actor)
          if(change.release)unassign.run(dept,code)
          return gaps(who,now)
        })
      },
      signal(dept,codes) {
        if(!Array.isArray(codes)||!codes.length||codes.length>8||new Set(codes).size!==codes.length||
          codes.some(code=>code==='manual'||!validTopic(code,dept)))throw new TypeError('INVALID_SIGNAL')
        const today=day()
        db.exec('BEGIN IMMEDIATE')
        try{
          expire.run(today-29)
          for(const code of codes)inc.run(dept,code,today)
          db.exec('COMMIT')
        }catch(error){db.exec('ROLLBACK');throw error}
      },
      trends(dept) {
        return Object.fromEntries(tally.all(dept,day()-29).map(({topic,n})=>[topic,n]))
      },
      submit(input,owner=null,who=null) {
        if(company!=='demo' && !owner)throw Error('PILOT_DENIED')
        const record = makeContribution(input, 'e-' + randomUUID(), Date.now());
        const { id, createdAt, dept, title, steps, check } = record;
        const save=()=>{
          if(record.gap){
            if(!who?.expert || who.dept!==dept || !who.demo && who.owner!==owner)throw Error('PILOT_DENIED')
            const item=gaps(who).find(r=>r.code===record.gap)
            if(!item?.mineToWrite || item.publication || item.pending)throw Error('REVIEW_CONFLICT')
          }
          try{insert.run(id, createdAt, dept, title, ...steps, check, record.insight??null,owner,
            record.interview?JSON.stringify(record.interview):null,record.gap??null)}
          catch(error){if(error.errcode===2067)throw Error('REVIEW_CONFLICT');throw error}
          return record
        }
        return record.gap ? locked(save) : save()
      },
      list: dept => list(recent, dept),
      published: dept => list(published, dept),
      forReview: dept => list(forReview, dept),
      review(dept, id, status,reviewer=null) {
        if(company!=='demo' && !reviewer)throw Error('PILOT_DENIED')
        if (typeof dept !== 'string' || typeof id !== 'string' || !['published', 'revoked'].includes(status)) {
          throw new Error('REVIEW_CONFLICT');
        }
        const row = update.get(status, dept, id, reviewer,reviewer, status);
        if (!row) throw new Error('REVIEW_CONFLICT');
        return fromRow(row);
      },
      close() {
        clearInterval(cleanup)
        if (db.isOpen) db.close();
      },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
