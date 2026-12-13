------------------------------- MODULE Saving -------------------------------
(* Saving a project in this browser, and leaving it for another one.
   Describes src/storage/library.ts, and `replace`, `install`, `preview` and `endPreview`
   in src/app/store.ts.

   JavaScript runs one piece of code at a time, up to the next `await`. So each action
   below is one such piece, and every other action can happen between two of them.

   A version is a number that stands for the content of a project. Every edit makes a
   new one. Version 0 is a template that nobody has edited.                          *)
EXTENDS Integers, Sequences, FiniteSets

CONSTANTS
  MaxEdits,      \* how many edits the user makes
  MaxSwitches,   \* how many times the user opens, creates or copies a project
  MaxFails,      \* how many writes the browser refuses
  MaxToggles,    \* how many times the user flips "Save changes automatically"
  MaxJobs,       \* "Save" is not pressed while this many saves are waiting
  Drags,         \* whether the user drags points in the shape editor
  Fixed,         \* the repairs that are in the code. Without one of them, the model shows the bug it repaired
  Break          \* one deliberate mistake, to show that the rules can fail. "none" is the code as it is

VARIABLES
  id, ver, rev,  \* project.id, its content, and `revision` in the store
  drag,          \* `held` in the store is set: a drag shows a design that is not an edit yet. `ver` is the design without it
  dirty, status, \* the same names in the store
  auto,          \* usePrefs.autoSave
  timer,         \* `pending`: the autosave timer is running
  disk,          \* the stored version of each project, or None
  jobs,          \* `queue`: saves in order. `next` is what the caller does after its `await save()`
  head,          \* the first write: "waiting", "stored" or "refused". The page has not heard yet
  reads,         \* get() calls on their way back, in order: for projectById when "Open" is pressed in
                 \* the library, and for the summary in `show` with autosave off. IndexedDB runs
                 \* reads and writes in the order they were issued. `behind` counts the writes it waits for
  asked,         \* the project waiting behind "Leave this project?", or Nobody
  edits, switches, fails, toggles,
  work,          \* for checking only: the versions that hold the user's latest work
  waived         \* for checking only: versions the user agreed to leave unsaved

vars == <<id,ver,rev,drag,dirty,status,auto,timer,disk,jobs,head,reads,asked,edits,switches,fails,toggles,work,waived>>
screen == <<id,ver,rev,drag,dirty,status>>
budget == <<edits,switches,fails,toggles>>

None == -1
Ids == {"A","B","C","D","E"}
Nobody == [id|->"",ver|->None]
Nothing == [do|->"nothing",id|->"",ver|->None]
NewId == <<"C","D","E">>[switches+1]   \* newId() never repeats. Allows three switches
Draft == 9                             \* the design a drag shows. No edit has made it
\* What a save stores, and what a copy is made of. Without the repair, that was whatever the screen showed.
Kept == IF drag /\ "drag" \notin Fixed THEN Draft ELSE ver

Init ==
  /\ id="A" /\ ver=1 /\ rev=0 /\ drag=FALSE /\ dirty=FALSE /\ status="Saved"
  /\ auto \in BOOLEAN
  /\ timer=FALSE /\ disk=[i \in Ids |-> CASE i="A" -> 1 [] i="B" -> 2 [] OTHER -> None]
  /\ jobs= <<>> /\ head="waiting" /\ reads= <<>> /\ asked=Nobody
  /\ edits=0 /\ switches=0 /\ fails=0 /\ toggles=0
  /\ work={1,2} /\ waived={}

-----------------------------------------------------------------------------
(* Pieces of library.ts. `queued` and `waiting` are the saves and reads before the step. *)

Read(for,i,r,behind) == [for|->for,id|->i,rev|->r,behind|->behind]
\* A get() issued now comes back after the save that storage is working on, if there is one.
Sent(queued) == IF queued= <<>> THEN 0 ELSE 1
\* With `reopen` repaired, projectById waits for the saves in `queue` before it asks storage. Such a read
\* is not in storage yet, so every get() issued in the meantime comes back before it. They stay last.
Waiting(r) == "reopen" \in Fixed /\ r.for="open" /\ r.behind>0
InStore(s) == SelectSeq(s,LAMBDA r: ~Waiting(r))
Late(s) == SelectSeq(s,Waiting)

\* save(), up to `await result`
Save(queued,i,v,r,next) ==
  /\ jobs'=Append(queued,[id|->i,ver|->v,rev|->r,next|->next])
  /\ status'="Saving" /\ timer'=FALSE

\* show() in openProject, up to its first `await`. `early` are the reads in storage, `late` the ones
\* that wait for `queue`, and `wait` is how many saves a get() issued now comes back after.
Show(queued,early,late,wait,t) ==
  IF "reopen" \in Fixed /\ t.id=id
  THEN /\ jobs'=queued /\ reads'=early \o late /\ asked'=Nobody /\ UNCHANGED <<id,ver,rev,drag,timer>>
  ELSE
  /\ id'=t.id /\ ver'=t.ver /\ rev'=rev+1 /\ drag'=FALSE /\ dirty'=TRUE /\ asked'=Nobody
  /\ IF auto
     THEN Save(queued,t.id,t.ver,rev+1,Nothing) /\ reads'=early \o late
     ELSE jobs'=queued /\ status'="Modified" /\ timer'=FALSE /\ reads'=early \o <<Read("card",t.id,rev+1,wait)>> \o late

\* openProject(t), up to its first `await`. `d` and `s` are `dirty` and `status` as it starts.
Open(queued,early,late,wait,t,d,s) ==
  IF "reopen" \in Fixed /\ t.id=id
  THEN /\ jobs'=queued /\ reads'=early \o late /\ dirty'=d /\ status'=s
       /\ UNCHANGED <<id,ver,rev,drag,timer,asked>>
  ELSE IF ~d \/ (Break="never ask" /\ ~auto)
  THEN Show(queued,early,late,wait,t)
  ELSE IF auto
  THEN /\ Save(queued,id,Kept,rev,[do|->"open",id|->t.id,ver|->t.ver])
       /\ reads'=early \o late /\ dirty'=d /\ UNCHANGED <<id,ver,rev,drag,asked>>
  ELSE /\ asked'=t /\ jobs'=queued /\ reads'=early \o late /\ dirty'=d /\ status'=s
       /\ UNCHANGED <<id,ver,rev,drag,timer>>

\* the end of saveCopy: replace() and then save(true)
ShowCopy(queued,t) ==
  /\ id'=t.id /\ ver'=t.ver /\ rev'=rev+1 /\ drag'=FALSE /\ dirty'=TRUE /\ asked'=Nobody
  /\ Save(queued,t.id,t.ver,rev+1,Nothing)

-----------------------------------------------------------------------------
(* What the user does *)

\* Letting go of a dragged point is an edit too. Every edit ends the drag first
Edit ==
  /\ edits<MaxEdits /\ edits'=edits+1
  /\ ver'=3+edits /\ rev'=rev+1 /\ drag'=FALSE /\ dirty'=TRUE /\ status'="Modified"
  /\ timer'=(auto /\ Break#"forget the timer")
  /\ work'=(work\{ver}) \cup {3+edits}
  /\ UNCHANGED <<id,auto,disk,jobs,head,reads,asked,switches,fails,toggles,waived>>

\* preview() in the store: a point of the outline follows the pointer
Drag ==
  /\ Drags /\ ~drag /\ drag'=TRUE
  /\ UNCHANGED <<id,ver,rev,dirty,status,auto,timer,disk,jobs,head,reads,asked,budget,work,waived>>

\* endPreview(): Escape, or the pointer is taken away
CancelDrag ==
  /\ drag /\ drag'=FALSE
  /\ UNCHANGED <<id,ver,rev,dirty,status,auto,timer,disk,jobs,head,reads,asked,budget,work,waived>>

PressSave ==
  /\ Len(jobs)<MaxJobs
  /\ Save(jobs,id,Kept,rev,Nothing)
  /\ UNCHANGED <<id,ver,rev,drag,dirty,auto,disk,head,reads,asked,budget,work,waived>>

ToggleAutosave ==
  /\ toggles<MaxToggles /\ toggles'=toggles+1
  /\ auto'=~auto /\ timer'=(~auto /\ dirty)
  /\ UNCHANGED <<screen,disk,jobs,head,reads,asked,edits,switches,fails,work,waived>>

\* "Create" in the preset library, or "Import file"
OpenNew ==
  /\ switches<MaxSwitches /\ switches'=switches+1
  /\ Open(jobs,InStore(reads),Late(reads),Sent(jobs),[id|->NewId,ver|->0],dirty,status)
  /\ UNCHANGED <<auto,disk,head,edits,fails,toggles,work,waived>>

\* "Open" in the library reads the stored project first
OpenStored ==
  /\ switches<MaxSwitches /\ switches'=switches+1
  /\ \E b \in {"A","B"}: b#id /\ reads'=Append(reads,Read("open",b,rev,IF "reopen" \in Fixed THEN Len(jobs) ELSE Sent(jobs)))
  /\ UNCHANGED <<screen,auto,timer,disk,jobs,head,asked,edits,fails,toggles,work,waived>>

SaveCopy ==
  /\ switches<MaxSwitches /\ switches'=switches+1
  /\ IF dirty /\ auto
     THEN /\ Save(jobs,id,Kept,rev,[do|->"copy",id|->NewId,ver|->Kept])
          /\ UNCHANGED <<id,ver,rev,drag,dirty,asked>>
     ELSE ShowCopy(jobs,[id|->NewId,ver|->Kept])
  /\ UNCHANGED <<auto,disk,head,reads,edits,fails,toggles,work,waived>>

LeaveWithoutSaving ==
  /\ asked#Nobody /\ waived'=waived \cup {ver}
  /\ Show(jobs,InStore(reads),Late(reads),Sent(jobs),asked) /\ ("reopen" \in Fixed /\ asked.id=id => UNCHANGED <<dirty,status>>)
  /\ UNCHANGED <<auto,disk,head,budget,work>>

Stay ==
  /\ asked#Nobody /\ asked'=Nobody
  /\ UNCHANGED <<screen,auto,timer,disk,jobs,head,reads,budget,work,waived>>

-----------------------------------------------------------------------------
(* What the browser does *)

TimerFires ==
  /\ timer /\ Save(jobs,id,Kept,rev,Nothing)
  /\ UNCHANGED <<id,ver,rev,drag,dirty,auto,disk,head,reads,asked,budget,work,waived>>

ReadsFirst == \A i \in 1..Len(reads): reads[i].behind>0

WriteIsStored ==
  /\ ReadsFirst /\ jobs# <<>> /\ head="waiting" /\ head'="stored"
  /\ disk'=[disk EXCEPT ![jobs[1].id]=jobs[1].ver]
  /\ UNCHANGED <<screen,auto,timer,jobs,reads,asked,budget,work,waived>>

WriteIsRefused ==
  /\ ReadsFirst /\ jobs# <<>> /\ head="waiting" /\ head'="refused"
  /\ fails<MaxFails /\ fails'=fails+1
  /\ UNCHANGED <<screen,auto,timer,disk,jobs,reads,asked,edits,switches,toggles,work,waived>>

\* the deliberate mistake "no queue": a later save overtakes the first
Overtake ==
  /\ Break="no queue" /\ Len(jobs)>1 /\ head="waiting"
  /\ jobs'= <<jobs[2],jobs[1]>> \o SubSeq(jobs,3,Len(jobs))
  /\ UNCHANGED <<screen,auto,timer,disk,head,reads,asked,budget,work,waived>>

\* save() runs on after `await result`, and its caller runs on after `await save()`. What the caller
\* asks storage for goes out before the next save in `queue` does, and before projectById goes on.
SaveReturns ==
  /\ head#"waiting" /\ head'="waiting"
  /\ LET job==jobs[1]  rest==Tail(jobs)  ok==head="stored"
         same==job.rev=rev \/ (Break="no revision check" /\ ok)
         d==IF ok /\ same THEN FALSE ELSE dirty
         s==IF ~same THEN status ELSE IF ok THEN "Saved" ELSE "Unavailable"
         Heard(r)==[i \in 1..Len(r)|->[r[i] EXCEPT !.behind=IF @>0 THEN @-1 ELSE 0]]
         early==Heard(InStore(reads))  late==Heard(Late(reads))  now==early \o late
         stay==jobs'=rest /\ reads'=now /\ dirty'=d /\ status'=s /\ UNCHANGED <<id,ver,rev,drag,timer>>
         t==[id|->job.next.id,ver|->job.next.ver]
     IN CASE job.next.do="nothing" -> stay /\ UNCHANGED asked
          [] job.next.do="open" ->
             IF ok \/ Break="ignore a refused save"
             THEN IF "open" \in Fixed THEN Open(rest,early,late,0,t,d,s)
                  ELSE Show(rest,early,late,0,t) /\ ("reopen" \in Fixed /\ t.id=id => dirty'=d /\ status'=s)
             ELSE stay /\ asked'=t
          [] job.next.do="copy" ->
             IF ok THEN ShowCopy(rest,IF "copy" \in Fixed THEN [t EXCEPT !.ver=Kept] ELSE t) /\ reads'=now
             ELSE stay /\ UNCHANGED asked
  /\ UNCHANGED <<auto,disk,budget,work,waived>>

ReadReturns ==
  /\ reads# <<>> /\ reads[1].behind=0 /\ reads[1].for="open"
  /\ Open(jobs,InStore(Tail(reads)),Late(Tail(reads)),Sent(jobs),[id|->reads[1].id,ver|->disk[reads[1].id]],dirty,status)
  /\ UNCHANGED <<auto,disk,head,budget,work,waived>>

CardReturns ==
  /\ reads# <<>> /\ reads[1].behind=0 /\ reads[1].for="card" /\ reads'=Tail(reads)
  /\ IF disk[reads[1].id]#None /\ ("card" \in Fixed => reads[1].rev=rev)
     THEN status'="Saved" /\ dirty'=FALSE ELSE UNCHANGED <<status,dirty>>
  /\ UNCHANGED <<id,ver,rev,drag,auto,timer,disk,jobs,head,asked,budget,work,waived>>

Next == \/ Edit \/ Drag \/ CancelDrag \/ PressSave \/ ToggleAutosave \/ OpenNew \/ OpenStored \/ SaveCopy
        \/ LeaveWithoutSaving \/ Stay \/ TimerFires \/ WriteIsStored \/ WriteIsRefused
        \/ Overtake \/ SaveReturns \/ ReadReturns \/ CardReturns

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
(* Rules *)

\* Your latest work is on screen, stored, being stored, or left behind because you said so.
NothingIsLost == \A v \in work: \/ v=ver \/ v \in waived
                                \/ \E i \in Ids: disk[i]=v
                                \/ \E j \in 1..Len(jobs): jobs[j].ver=v

\* When the app shows "Saved", or lets you leave without asking, the design as your edits made it is stored.
SavedIsTrue == status="Saved" \/ ~dirty => disk[id]=ver

\* With autosave on, a change is always waiting to be saved, or the app says that saving failed.
AutosaveCatchesUp == auto /\ dirty => timer \/ jobs# <<>> \/ status="Unavailable"
=============================================================================
