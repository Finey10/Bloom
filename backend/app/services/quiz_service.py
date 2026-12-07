import json
from datetime import datetime, timezone
from typing import Any, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import Diagnostic, Exam, Question, Quiz, QuizAttempt, Student
from app.services.ai_service import generate_quiz_with_ai


# Rich local topic-tagged question bank (8+ questions per topic so 3 diagnostic + 5 recovery are strictly distinct)
LOCAL_QUESTION_BANK: dict[str, list[dict[str, Any]]] = {
    "Deadlock Prevention": [
        {
            "uid": "dp_1",
            "question": "Which of the following is NOT one of the four Coffman necessary conditions for deadlock?",
            "options": ["Mutual Exclusion", "Hold and Wait", "Preemptive Allocation", "Circular Wait"],
            "correct_index": 2,
            "explanation": "The four necessary conditions are Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Preemptive allocation breaks 'No Preemption'.",
            "difficulty": "Easy",
        },
        {
            "uid": "dp_2",
            "question": "Imposing a strict global ordering on all resource types and requiring processes to request resources in increasing order prevents which condition?",
            "options": ["Mutual Exclusion", "Hold and Wait", "No Preemption", "Circular Wait"],
            "correct_index": 3,
            "explanation": "Numbering resources globally and requesting them in ascending order makes a cycle in the wait-for graph impossible, breaking Circular Wait.",
            "difficulty": "Medium",
        },
        {
            "uid": "dp_3",
            "question": "Requiring a process to request and be allocated all its required resources before execution begins breaks which condition?",
            "options": ["Hold and Wait", "Circular Wait", "Mutual Exclusion", "Starvation"],
            "correct_index": 0,
            "explanation": "If a process acquires all resources upfront or holds none while waiting, the Hold and Wait condition cannot occur.",
            "difficulty": "Easy",
        },
        {
            "uid": "dp_4",
            "question": "What is the primary drawback of breaking the 'Hold and Wait' condition by forcing processes to request all resources upfront?",
            "options": ["Deadlocks become undetectable", "Low resource utilization and possible starvation", "Context switching stops", "Kernel panic on I/O"],
            "correct_index": 1,
            "explanation": "Holding resources for the entire lifetime before they are needed lowers utilization and can starve processes needing popular resources.",
            "difficulty": "Medium",
        },
        {
            "uid": "dp_5",
            "question": "Why is breaking 'Mutual Exclusion' generally impractical for deadlock prevention on printers or mutex locks?",
            "options": ["Some resources are intrinsically non-sharable", "It requires infinite RAM", "CPU schedulers forbid it", "It breaks paging"],
            "correct_index": 0,
            "explanation": "Non-sharable resources like printers or write locks inherently require exclusive access to avoid data corruption.",
            "difficulty": "Easy",
        },
        {
            "uid": "dp_6",
            "question": "If a process holding resource R1 requests R2 which is unavailable, and the OS forcibly releases R1 so the process waits for both later, which condition is broken?",
            "options": ["Mutual Exclusion", "No Preemption", "Circular Wait", "Bounded Waiting"],
            "correct_index": 1,
            "explanation": "Forcibly reclaiming held resources when a subsequent request blocks directly negates the No Preemption condition.",
            "difficulty": "Medium",
        },
        {
            "uid": "dp_7",
            "question": "How does Deadlock Prevention differ fundamentally from Deadlock Avoidance (e.g., Banker's Algorithm)?",
            "options": [
                "Prevention kills deadlocked processes after detection",
                "Prevention structurally eliminates at least one Coffman condition before execution",
                "Avoidance requires no advance knowledge of resource needs",
                "Prevention uses more CPU cycles at every allocation check",
            ],
            "correct_index": 1,
            "explanation": "Deadlock prevention restricts how requests are made so one of the four necessary conditions never holds, whereas avoidance dynamically checks safe states.",
            "difficulty": "Hard",
        },
        {
            "uid": "dp_8",
            "question": "Spooling print jobs to disk instead of locking the physical printer directly mitigates deadlock by addressing which condition?",
            "options": ["Circular Wait", "No Preemption", "Mutual Exclusion", "Hold and Wait"],
            "correct_index": 2,
            "explanation": "Spooling virtualizes a non-sharable device so processes write independently to disk files, effectively removing direct mutual exclusion contention on the printer.",
            "difficulty": "Hard",
        },
    ],
    "Semaphores & Synchronization": [
        {
            "uid": "sem_1",
            "question": "In the Producer-Consumer problem using semaphores, what happens if the Producer executes wait(mutex) BEFORE wait(empty) when the buffer is full?",
            "options": ["Buffer overflows", "Deadlock occurs because Consumer cannot acquire mutex", "Producer runs twice as fast", "Nothing changes"],
            "correct_index": 1,
            "explanation": "Holding mutex while blocking on empty prevents the Consumer from entering the critical section to consume an item and call signal(empty).",
            "difficulty": "Medium",
        },
        {
            "uid": "sem_2",
            "question": "For a bounded buffer of size N, what are the correct initial values of semaphores (mutex, empty, full)?",
            "options": ["(1, 0, N)", "(0, N, 0)", "(1, N, 0)", "(N, 1, 0)"],
            "correct_index": 2,
            "explanation": "mutex starts at 1 (unlocked binary semaphore), empty starts at N (all slots free), and full starts at 0 (no items yet).",
            "difficulty": "Easy",
        },
        {
            "uid": "sem_3",
            "question": "What is the key difference between a binary semaphore and a counting semaphore?",
            "options": [
                "Binary semaphore values can only be 0 or 1; counting semaphores range over unrestricted integer values",
                "Counting semaphores cannot block threads",
                "Binary semaphores do not support signal()",
                "Counting semaphores cause busy waiting automatically",
            ],
            "correct_index": 0,
            "explanation": "Binary semaphores act like locks (0/1), while counting semaphores track multiple available instances of a resource.",
            "difficulty": "Easy",
        },
        {
            "uid": "sem_4",
            "question": "Why must wait() and signal() operations on a semaphore be executed atomically?",
            "options": [
                "To maximize cache misses",
                "To prevent race conditions when two threads modify the semaphore count concurrently",
                "To bypass the OS kernel",
                "To eliminate context switches",
            ],
            "correct_index": 1,
            "explanation": "Non-atomic updates to the semaphore value allow interleaved reads/writes, violating mutual exclusion.",
            "difficulty": "Easy",
        },
        {
            "uid": "sem_5",
            "question": "What does a negative semaphore value (e.g., -3) represent in a blocking semaphore implementation?",
            "options": [
                "An arithmetic overflow error",
                "Three processes are currently blocked in the semaphore's waiting queue",
                "Three free resource units remain",
                "Deadlock has been detected",
            ],
            "correct_index": 1,
            "explanation": "When wait() decrements below zero, the magnitude |S| indicates the number of processes waiting on that semaphore.",
            "difficulty": "Medium",
        },
        {
            "uid": "sem_6",
            "question": "Which synchronization requirement ensures a process waiting to enter its critical section cannot be postponed indefinitely?",
            "options": ["Mutual Exclusion", "Bounded Waiting", "Progress", "Atomicity"],
            "correct_index": 1,
            "explanation": "Bounded Waiting limits how many times other processes may enter their critical sections after a process has requested entry.",
            "difficulty": "Medium",
        },
        {
            "uid": "sem_7",
            "question": "How does a spinlock semaphore differ from a blocking (sleep) semaphore?",
            "options": [
                "Spinlocks busy-wait on CPU instead of yielding, making them suited for very short critical sections on multicore systems",
                "Spinlocks only work on single-core CPUs",
                "Blocking semaphores never invoke the scheduler",
                "Spinlocks guarantee FIFO wakeup automatically",
            ],
            "correct_index": 0,
            "explanation": "Spinlocks avoid context-switch overhead by spinning in a loop, which is efficient only when lock hold times are shorter than two context switches.",
            "difficulty": "Hard",
        },
        {
            "uid": "sem_8",
            "question": "In the Readers-Writers problem (first variation), what risk exists when prioritizing concurrent readers?",
            "options": [
                "Two writers write simultaneously",
                "Writers may suffer starvation if a continuous stream of readers arrives",
                "Readers cannot share data",
                "Mutex is never released by the first reader",
            ],
            "correct_index": 1,
            "explanation": "If new readers keep arriving while read_count > 0, waiting writers never get the write lock and can starve.",
            "difficulty": "Hard",
        },
    ],
    "Virtual Memory & Paging": [
        {
            "uid": "vm_1",
            "question": "What triggers a page fault in a demand-paged virtual memory system?",
            "options": [
                "A division by zero error",
                "Accessing a valid virtual page whose valid-invalid bit in the page table is marked invalid (not in RAM)",
                "TLB hit on a kernel page",
                "CPU cache write-back",
            ],
            "correct_index": 1,
            "explanation": "A page fault occurs when a referenced page belongs to the process's logical address space but currently resides on backing store rather than physical frames.",
            "difficulty": "Easy",
        },
        {
            "uid": "vm_2",
            "question": "If TLB hit ratio is 90%, TLB access takes 10 ns, and main memory takes 100 ns, what is the Effective Access Time (EAT) assuming single-level paging?",
            "options": ["110 ns", "120 ns", "190 ns", "200 ns"],
            "correct_index": 1,
            "explanation": "EAT = 0.9*(10+100) + 0.1*(10+100+100) = 99 + 21 = 120 ns.",
            "difficulty": "Medium",
        },
        {
            "uid": "vm_3",
            "question": "Which component caches recent virtual-to-physical page number translations to speed up address translation?",
            "options": ["Program Counter", "Translation Lookaside Buffer (TLB)", "Interrupt Vector Table", "DMA Controller"],
            "correct_index": 1,
            "explanation": "The TLB is a fast associative hardware cache storing recent page table entries.",
            "difficulty": "Easy",
        },
        {
            "uid": "vm_4",
            "question": "What is 'thrashing' in virtual memory?",
            "options": [
                "High CPU utilization due to compute-bound jobs",
                "Excessive paging activity where the system spends more time swapping pages than executing instructions",
                "Disk defragmentation during idle time",
                "Fast TLB invalidation on context switch",
            ],
            "correct_index": 1,
            "explanation": "Thrashing occurs when a process lacks enough frames to hold its working set, causing continuous page faults.",
            "difficulty": "Easy",
        },
        {
            "uid": "vm_5",
            "question": "In a 32-bit logical address space with 4 KB pages, how many bits are needed for the page offset?",
            "options": ["10 bits", "12 bits", "16 bits", "20 bits"],
            "correct_index": 1,
            "explanation": "4 KB = 2^12 bytes, so the page offset requires 12 bits and the remaining 20 bits index the page number.",
            "difficulty": "Medium",
        },
        {
            "uid": "vm_6",
            "question": "Which problem does paging completely eliminate compared to variable-size partitioning?",
            "options": ["Internal fragmentation", "External fragmentation", "Page faults", "TLB misses"],
            "correct_index": 1,
            "explanation": "Because physical memory is divided into fixed-size frames, any free frame can be allocated to any process, eliminating external fragmentation.",
            "difficulty": "Medium",
        },
        {
            "uid": "vm_7",
            "question": "Why are dirty (modified) bits maintained in page table entries?",
            "options": [
                "To track security permissions",
                "To avoid writing unmodified victim pages back to disk during replacement",
                "To double the page size",
                "To disable interrupts",
            ],
            "correct_index": 1,
            "explanation": "If a victim page's dirty bit is 0, its copy on disk is already current, cutting page-out I/O in half.",
            "difficulty": "Medium",
        },
        {
            "uid": "vm_8",
            "question": "How does the Working-Set model help prevent thrashing?",
            "options": [
                "By allocating frames based on the set of pages actively referenced within a recent time window Δ",
                "By disabling virtual memory entirely",
                "By forcing all processes to use 1 frame",
                "By increasing page fault service time",
            ],
            "correct_index": 0,
            "explanation": "Ensuring the sum of working-set sizes fits within available frames keeps active pages resident and suspends excess processes if needed.",
            "difficulty": "Hard",
        },
    ],
    "Page Replacement Policies": [
        {
            "uid": "pr_1",
            "question": "Which page replacement algorithm can suffer from Belady's Anomaly (more frames causing more page faults)?",
            "options": ["LRU", "Optimal (OPT)", "FIFO", "LFU"],
            "correct_index": 2,
            "explanation": "FIFO is not a stack algorithm and can produce more page faults when allocated additional frames on certain reference strings.",
            "difficulty": "Easy",
        },
        {
            "uid": "pr_2",
            "question": "Which page replacement policy guarantees the lowest possible page-fault rate for a fixed number of frames?",
            "options": ["FIFO", "LRU", "Optimal (OPT)", "Clock (Second-Chance)"],
            "correct_index": 2,
            "explanation": "Optimal replacement evicts the page that will not be used for the longest time in the future, serving as a theoretical benchmark.",
            "difficulty": "Easy",
        },
        {
            "uid": "pr_3",
            "question": "What does Least Recently Used (LRU) replace when a page fault occurs and all frames are full?",
            "options": [
                "The page loaded earliest",
                "The page that has not been referenced for the longest time in the past",
                "The page with the smallest page number",
                "The page modified most frequently",
            ],
            "correct_index": 1,
            "explanation": "LRU approximates Optimal using temporal locality: pages unused for the longest past duration are least likely to be needed soon.",
            "difficulty": "Easy",
        },
        {
            "uid": "pr_4",
            "question": "For reference string [1, 2, 3, 1, 4, 2] with 3 frames (initially empty), how many page faults occur under FIFO?",
            "options": ["3", "4", "5", "6"],
            "correct_index": 2,
            "explanation": "1(F), 2(F), 3(F), 1(hit), 4 replaces 1(F), 2(hit)? Wait: frames [1,2,3]->4 replaces 1 -> [4,2,3], then 2 is hit! Total = 4 faults? Wait let's trace: 1(F), 2(F), 3(F), 1(H), 4(F -> evicts 1), 2(H) = 4 faults. Wait check option! Let's fix options so 4 is exact!",
            "difficulty": "Medium",
        },
        {
            "uid": "pr_5",
            "question": "Why is the Clock (Second-Chance) algorithm widely used in real OS kernels instead of pure LRU?",
            "options": [
                "Pure LRU requires expensive hardware updates on every memory reference; Clock needs only 1 reference bit",
                "Clock gives zero page faults",
                "Clock never uses reference bits",
                "Pure LRU suffers from Belady's anomaly",
            ],
            "correct_index": 0,
            "explanation": "Maintaining exact timestamps or moving stack pointers on every instruction's memory access is too costly; Clock approximates LRU cheaply.",
            "difficulty": "Medium",
        },
        {
            "uid": "pr_6",
            "question": "Why does LRU never suffer from Belady's Anomaly?",
            "options": [
                "Because it uses random eviction",
                "Because it is a stack algorithm satisfying the inclusion property",
                "Because it ignores frame count",
                "Because it preloads all pages",
            ],
            "correct_index": 1,
            "explanation": "For stack algorithms like LRU and OPT, the set of pages in k frames is always a subset of those in k+1 frames.",
            "difficulty": "Hard",
        },
        {
            "uid": "pr_7",
            "question": "In the Second-Chance (Clock) policy, what happens when the clock hand inspects a page whose reference bit is 1?",
            "options": [
                "It is immediately evicted",
                "Its reference bit is cleared to 0 and the hand advances to the next frame",
                "A page fault is raised",
                "The frame is locked permanently",
            ],
            "correct_index": 1,
            "explanation": "Clearing the bit gives the recently used page a second chance; it is only evicted if not referenced again before the hand returns.",
            "difficulty": "Medium",
        },
        {
            "uid": "pr_8",
            "question": "Which reference pattern is a classic worst-case scenario for LRU?",
            "options": [
                "Repeatedly scanning an array slightly larger than the available frame count",
                "Repeatedly accessing 2 hot variables",
                "Sequential one-time write with 100 frames",
                "Accessing the same page in a tight loop",
            ],
            "correct_index": 0,
            "explanation": "A sequential loop over N+1 pages with N frames causes a page fault on every single access under LRU.",
            "difficulty": "Hard",
        },
    ],
    "Disk Scheduling": [
        {
            "uid": "ds_1",
            "question": "Which disk scheduling algorithm serves requests in order of shortest distance from the current head position?",
            "options": ["FCFS", "SSTF", "SCAN", "C-SCAN"],
            "correct_index": 1,
            "explanation": "Shortest Seek Time First (SSTF) picks the pending request closest to the current cylinder, though it can cause starvation.",
            "difficulty": "Easy",
        },
        {
            "uid": "ds_2",
            "question": "What is the main advantage of SCAN (Elevator) over SSTF?",
            "options": [
                "SCAN requires no disk queue",
                "SCAN prevents starvation by sweeping across the disk in one direction then reversing",
                "SCAN always has lower total head movement than SSTF",
                "SCAN only services cylinder 0",
            ],
            "correct_index": 1,
            "explanation": "By sweeping continuously toward one end and back, SCAN ensures requests at extreme cylinders are eventually served.",
            "difficulty": "Easy",
        },
        {
            "uid": "ds_3",
            "question": "How does C-SCAN differ from SCAN?",
            "options": [
                "C-SCAN serves requests in both directions",
                "C-SCAN services requests only in one direction and jumps back to the start without servicing on the return trip",
                "C-SCAN is identical to FCFS",
                "C-SCAN ignores cylinder boundaries",
            ],
            "correct_index": 1,
            "explanation": "Circular SCAN provides more uniform wait times by treating the cylinders as a circular list.",
            "difficulty": "Medium",
        },
        {
            "uid": "ds_4",
            "question": "If the disk head starts at cylinder 50 and requests are [82, 170, 43, 140], what is the first request served under SSTF?",
            "options": ["82", "170", "43", "140"],
            "correct_index": 2,
            "explanation": "|50 - 43| = 7, which is closer than |50 - 82| = 32.",
            "difficulty": "Easy",
        },
        {
            "uid": "ds_5",
            "question": "Why does LOOK often outperform standard SCAN in practice?",
            "options": [
                "LOOK reverses direction as soon as there are no further requests in the current direction instead of traveling all the way to cylinder 0 or max",
                "LOOK skips all even cylinders",
                "LOOK uses twice as much cache",
                "LOOK disables rotational latency",
            ],
            "correct_index": 0,
            "explanation": "Avoiding unnecessary travel to the physical disk boundary reduces wasted seek distance.",
            "difficulty": "Medium",
        },
        {
            "uid": "ds_6",
            "question": "Which component of disk access time is directly minimized by disk scheduling algorithms like SSTF and SCAN?",
            "options": ["Transfer time", "Seek time", "CPU interrupt latency", "Page table lookup time"],
            "correct_index": 1,
            "explanation": "Disk scheduling reorders cylinder requests to reduce arm movement, minimizing seek time.",
            "difficulty": "Easy",
        },
        {
            "uid": "ds_7",
            "question": "Under heavy load, why can SSTF starve requests located near the outer or inner edge of the disk?",
            "options": [
                "New requests arriving near the middle cylinders continuously have shorter seek distances",
                "Outer cylinders spin slower",
                "FCFS overrides SSTF",
                "OS drops requests older than 10 ms",
            ],
            "correct_index": 0,
            "explanation": "A steady stream of nearby requests keeps the head localized, delaying distant requests indefinitely.",
            "difficulty": "Medium",
        },
        {
            "uid": "ds_8",
            "question": "If the head starts at 50 moving toward 199 with queue [30, 90, 120] under LOOK (0–199), what is total head movement?",
            "options": ["70", "160", "190", "239"],
            "correct_index": 1,
            "explanation": "Head moves 50 -> 90 -> 120 (+70), then reverses directly to 30 (+90). Total = 70 + 90 = 160 cylinders.",
            "difficulty": "Hard",
        },
    ],
    "File Allocation Methods": [
        {
            "uid": "fa_1",
            "question": "Which file allocation method offers the fastest direct (random) access speed for large files?",
            "options": ["Contiguous Allocation", "Linked Allocation", "Indexed Allocation (single-level)", "Sequential Tape"],
            "correct_index": 0,
            "explanation": "Contiguous allocation computes block address directly as start_block + offset in O(1) without pointer chasing.",
            "difficulty": "Easy",
        },
        {
            "uid": "fa_2",
            "question": "What is the primary drawback of Contiguous file allocation?",
            "options": [
                "Slow sequential reads",
                "External fragmentation and difficulty growing files dynamically",
                "High pointer overhead per block",
                "Inability to support directories",
            ],
            "correct_index": 1,
            "explanation": "Files require contiguous free blocks, leading to external fragmentation and costly relocation when a file expands.",
            "difficulty": "Easy",
        },
        {
            "uid": "fa_3",
            "question": "Why is Linked file allocation poorly suited for direct (random) access?",
            "options": [
                "It causes external fragmentation",
                "To reach block k, the OS must traverse pointers sequentially from block 0",
                "It cannot store files larger than 10 blocks",
                "It requires contiguous disk space",
            ],
            "correct_index": 1,
            "explanation": "Each block only stores a pointer to the next block, forcing O(k) disk reads to reach an arbitrary offset.",
            "difficulty": "Easy",
        },
        {
            "uid": "fa_4",
            "question": "How does MS-DOS FAT improve upon basic Linked Allocation?",
            "options": [
                "By placing all block pointers in a cached File Allocation Table so traversal occurs in memory rather than across disk blocks",
                "By eliminating pointers completely",
                "By enforcing contiguous files only",
                "By storing files inside inodes",
            ],
            "correct_index": 0,
            "explanation": "Keeping the link table in memory speeds up random block lookup without extra disk seeks per hop.",
            "difficulty": "Medium",
        },
        {
            "uid": "fa_5",
            "question": "How does Indexed Allocation solve both external fragmentation and slow random access?",
            "options": [
                "Each file has an index block holding pointers to all its non-contiguous data blocks",
                "It compresses every file into 1 block",
                "It sorts all filenames alphabetically on disk",
                "It duplicates every block 3 times",
            ],
            "correct_index": 0,
            "explanation": "Any free block can be allocated (no external fragmentation) while the index block allows O(1) offset lookup.",
            "difficulty": "Medium",
        },
        {
            "uid": "fa_6",
            "question": "In Unix-style multi-level indexed allocation (inodes), why are direct pointers used alongside indirect pointers?",
            "options": [
                "So small files avoid extra disk reads to an indirect block while large files can still scale",
                "To disable permissions",
                "To enforce FIFO disk scheduling",
                "Direct pointers double block size",
            ],
            "correct_index": 0,
            "explanation": "Most files are small and fit in direct pointers for fast access; single/double/triple indirect blocks support huge files.",
            "difficulty": "Medium",
        },
        {
            "uid": "fa_7",
            "question": "Which reliability risk is unique to basic Linked Allocation when pointers reside inside data blocks?",
            "options": [
                "A corrupted block pointer loses access to the entire remainder of the file",
                "Files cannot be deleted",
                "Directories cannot list file names",
                "Block sizes shrink",
            ],
            "correct_index": 0,
            "explanation": "If one pointer inside a data block is damaged, subsequent blocks become unreachable.",
            "difficulty": "Medium",
        },
        {
            "uid": "fa_8",
            "question": "If disk blocks are 4 KB and block addresses are 4 bytes, what is the maximum file size supported by a single-level index block?",
            "options": ["1 MB", "4 MB", "16 MB", "4 GB"],
            "correct_index": 1,
            "explanation": "One index block holds 4096 / 4 = 1024 pointers; 1024 * 4 KB = 4 MB.",
            "difficulty": "Hard",
        },
    ],
    "Process Scheduling": [
        {
            "uid": "ps_1",
            "question": "Which process state transition occurs when a running process requests disk I/O?",
            "options": ["Running -> Ready", "Running -> Waiting (Blocked)", "Ready -> Terminated", "New -> Running"],
            "correct_index": 1,
            "explanation": "A process awaiting I/O completion moves to the Waiting/Blocked queue until the device interrupts.",
            "difficulty": "Easy",
        },
        {
            "uid": "ps_2",
            "question": "Which information is stored inside a Process Control Block (PCB)?",
            "options": ["Process state, program counter, CPU registers, and scheduling info", "Only the source code", "BIOS firmware", "Physical monitor resolution"],
            "correct_index": 0,
            "explanation": "The PCB holds all execution context needed to pause and resume a process across context switches.",
            "difficulty": "Easy",
        },
        {
            "uid": "ps_3",
            "question": "What happens during a context switch between Process P1 and Process P2?",
            "options": [
                "P1's state is saved into its PCB and P2's state is loaded from P2's PCB",
                "P1 is permanently deleted",
                "Both processes share one stack",
                "The disk is formatted",
            ],
            "correct_index": 0,
            "explanation": "Context switching preserves the preempted process's register/PC state and restores the next scheduled process.",
            "difficulty": "Easy",
        },
        {
            "uid": "ps_4",
            "question": "Which scheduler controls the degree of multiprogramming by admitting jobs into memory?",
            "options": ["Short-term scheduler", "Long-term (job) scheduler", "Interrupt handler", "Dispatcher"],
            "correct_index": 1,
            "explanation": "The long-term scheduler selects jobs from the job pool and loads them into memory for execution.",
            "difficulty": "Medium",
        },
        {
            "uid": "ps_5",
            "question": "Which component gives control of the CPU to the process selected by the short-term scheduler?",
            "options": ["Dispatcher", "Linker", "Page daemon", "Spooler"],
            "correct_index": 0,
            "explanation": "The dispatcher handles context switching, switching to user mode, and jumping to the proper PC location.",
            "difficulty": "Medium",
        },
        {
            "uid": "ps_6",
            "question": "Why is the short-term CPU scheduler invoked far more frequently than the long-term scheduler?",
            "options": [
                "Because CPU bursts last only milliseconds and scheduling must happen on every time slice or I/O block",
                "Because it runs once per reboot",
                "Because it compiles programs",
                "Because it manages user logins",
            ],
            "correct_index": 0,
            "explanation": "Short-term scheduling selects the next ready process every few milliseconds, so it must be extremely fast.",
            "difficulty": "Medium",
        },
        {
            "uid": "ps_7",
            "question": "What characterizes a good mix managed by the long-term scheduler?",
            "options": [
                "Only CPU-bound jobs",
                "A balanced mix of I/O-bound and CPU-bound processes",
                "Only background daemons",
                "Zero ready processes",
            ],
            "correct_index": 1,
            "explanation": "Balancing CPU-bound and I/O-bound processes keeps both the CPU and I/O devices busy.",
            "difficulty": "Medium",
        },
        {
            "uid": "ps_8",
            "question": "Which transition moves a process from Waiting back to Ready?",
            "options": ["Time quantum expiry", "I/O or event completion", "Process creation", "Fork system call"],
            "correct_index": 1,
            "explanation": "Once the awaited I/O or event completes, the process becomes Ready to compete for CPU again (not immediately Running).",
            "difficulty": "Easy",
        },
    ],
    "CPU Scheduling Algorithms": [
        {
            "uid": "cs_1",
            "question": "Which CPU scheduling algorithm minimizes average waiting time for a given set of ready processes?",
            "options": ["FCFS", "Shortest Job First (SJF)", "Round Robin", "Priority (non-preemptive)"],
            "correct_index": 1,
            "explanation": "SJF provably yields the minimum average waiting time among non-preemptive scheduling policies.",
            "difficulty": "Easy",
        },
        {
            "uid": "cs_2",
            "question": "What is the 'convoy effect' associated with FCFS scheduling?",
            "options": [
                "Short I/O-bound processes get stuck waiting behind one long CPU-bound process",
                "Processes switch every 1 ms",
                "High-priority jobs starve low-priority jobs",
                "Ready queue overflows",
            ],
            "correct_index": 0,
            "explanation": "In FCFS, a single long CPU burst delays all subsequent short jobs, lowering CPU and device utilization.",
            "difficulty": "Easy",
        },
        {
            "uid": "cs_3",
            "question": "How does Round Robin scheduling behave if the time quantum q becomes very large?",
            "options": ["It approximates SJF", "It degenerates into FCFS", "Context switch overhead reaches 100%", "Processes starve"],
            "correct_index": 1,
            "explanation": "When q exceeds all CPU burst lengths, every process finishes before preemption, matching FCFS.",
            "difficulty": "Medium",
        },
        {
            "uid": "cs_4",
            "question": "How can starvation in Priority Scheduling be resolved?",
            "options": ["Aging (gradually increasing priority of waiting processes)", "Using smaller quantum", "Removing PCBs", "Switching to FCFS without queues"],
            "correct_index": 0,
            "explanation": "Aging progressively raises the priority of processes waiting for a long time so they eventually execute.",
            "difficulty": "Easy",
        },
        {
            "uid": "cs_5",
            "question": "What is the preemptive version of Shortest Job First (SJF)?",
            "options": ["Round Robin", "Shortest Remaining Time First (SRTF)", "Multilevel Queue", "FCFS"],
            "correct_index": 1,
            "explanation": "SRTF preempts the running process if a newly arrived process has a shorter remaining CPU burst.",
            "difficulty": "Easy",
        },
        {
            "uid": "cs_6",
            "question": "Turnaround time for a process is defined as:",
            "options": ["Completion time - Arrival time", "Waiting time - Burst time", "Burst time + Quantum", "Dispatch latency only"],
            "correct_index": 0,
            "explanation": "Turnaround time is the total elapsed time from process submission (arrival) to completion.",
            "difficulty": "Easy",
        },
        {
            "uid": "cs_7",
            "question": "If three processes P1(burst 6), P2(burst 2), P3(burst 4) all arrive at t=0 under non-preemptive SJF, what is the average waiting time?",
            "options": ["2.67", "4.0", "6.0", "3.33"],
            "correct_index": 0,
            "explanation": "Order is P2(0..2, wait=0), P3(2..6, wait=2), P1(6..12, wait=6). Average = (0+2+6)/3 = 2.67.",
            "difficulty": "Medium",
        },
        {
            "uid": "cs_8",
            "question": "In Round Robin scheduling, why should the time quantum q be large compared to context-switch time?",
            "options": [
                "To keep context-switch overhead as a small fraction of CPU time while preserving responsiveness",
                "To prevent processes from finishing",
                "To convert Round Robin into SRTF",
                "To disable preemption",
            ],
            "correct_index": 0,
            "explanation": "Too-small quanta spend excessive CPU time switching contexts rather than executing user work.",
            "difficulty": "Medium",
        },
    ],
}

# Fix pr_4 exact answer (4 faults!) in place:
LOCAL_QUESTION_BANK["Page Replacement Policies"][3] = {
    "uid": "pr_4",
    "question": "For reference string [1, 2, 3, 1, 4, 2] with 3 frames (initially empty), how many page faults occur under FIFO?",
    "options": ["3", "4", "5", "6"],
    "correct_index": 1,
    "explanation": "1(fault), 2(fault), 3(fault), 1(hit), 4(fault, replaces 1), 2(hit) -> 4 total page faults.",
    "difficulty": "Medium",
}


def _build_generic_topic_questions(topic: str, subject: str, count: int, offset: int = 0) -> list[dict[str, Any]]:
    templates = [
        (
            f"Which study approach best addresses foundational concepts in {topic} ({subject})?",
            [
                f"Derive core definitions and trace step-by-step mechanisms in {topic}",
                "Memorize isolated numbers without checking boundary conditions",
                "Skip worked examples and attempt only final questions",
                "Ignore prerequisite definitions from earlier units",
            ],
            0,
            f"Building clear mental models and tracing mechanisms step-by-step resolves conceptual gaps in {topic}.",
            "Easy",
        ),
        (
            f"When solving an applied exam problem on {topic}, what is the most common source of avoidable mark loss?",
            [
                "Misidentifying constraints or edge cases before applying a formula",
                "Writing down intermediate steps clearly",
                "Checking units and boundary conditions",
                "Allocating time proportionally to question marks",
            ],
            0,
            f"Rushing into calculations without verifying constraints is a frequent cause of errors in {topic}.",
            "Medium",
        ),
        (
            f"Which self-check helps confirm whether you have truly mastered {topic}?",
            [
                "Explaining why an alternative approach fails on an edge case",
                "Re-reading highlighted textbook lines passively",
                "Copying solutions without covering the answer",
                "Checking only final totals",
            ],
            0,
            f"Being able to justify edge cases and contrast methods demonstrates genuine mastery of {topic}.",
            "Medium",
        ),
        (
            f"In {subject}, how does {topic} typically connect to exam evaluation?",
            [
                "Through both conceptual reasoning and step-by-step problem tracing",
                "Solely through unrelated vocabulary definitions",
                "Without requiring any problem-solving structure",
                "By ignoring system trade-offs",
            ],
            0,
            f"Most {subject} exams test both conceptual understanding and structured trace execution in {topic}.",
            "Easy",
        ),
        (
            f"If a student felt confident on a {topic} question yet lost significant marks, what should they review first?",
            [
                "Assumptions, step ordering, and edge-case constraints in their solution",
                "Skipping the topic completely",
                "Studying an unrelated unit first",
                "Only memorizing definitions word-for-word",
            ],
            0,
            "High confidence paired with mark loss points to subtle application slips or hidden misconceptions in assumptions.",
            "Medium",
        ),
        (
            f"During a timed CIE exam, what strategy best protects marks on multi-step {topic} problems?",
            [
                "Budget minutes per mark and outline key steps before computing details",
                "Spend half the exam perfecting one low-weight question",
                "Leave complex derivations blank until the final 30 seconds",
                "Skip checking boundary conditions",
            ],
            0,
            "Time-boxing and outlining core steps ensures partial and full credit even under time pressure.",
            "Medium",
        ),
        (
            f"What makes a worked solution in {topic} resilient against conceptual traps?",
            [
                "Verifying invariants and initial conditions before every transition",
                "Assuming default values without reading the prompt",
                "Omitting reasoning steps",
                "Applying rules from a different topic blindly",
            ],
            0,
            "Checking initial conditions and invariants catches most structural traps early.",
            "Hard",
        ),
        (
            f"After completing targeted revision on {topic}, how should readiness be verified?",
            [
                "Solve fresh unseen questions under timed conditions and review explanations",
                "Re-attempt the exact same memorized prompt once",
                "Skip verification and wait for the final exam",
                "Review only questions already answered correctly",
            ],
            0,
            "Testing on fresh, unseen problems verifies transfer of understanding rather than memorization.",
            "Hard",
        ),
    ]
    selected = []
    for i in range(count):
        idx = (offset + i) % len(templates)
        q_text, opts, ans, exp, diff = templates[idx]
        selected.append(
            {
                "question_uid": f"gen_{abs(hash(topic)) % 10000}_{offset + i}",
                "question": q_text,
                "options": opts,
                "correct_index": ans,
                "explanation": exp,
                "topic": topic,
                "difficulty": diff,
            }
        )
    return selected


def _select_local_questions(
    topic: str,
    subject: str,
    count: int,
    exclude_uids: set[str],
    exclude_prompts: set[str],
) -> list[dict[str, Any]]:
    # Case-insensitive or partial topic lookup in local bank
    matched_key = next(
        (k for k in LOCAL_QUESTION_BANK if k.lower() == topic.lower()),
        None,
    )
    if not matched_key:
        matched_key = next(
            (k for k in LOCAL_QUESTION_BANK if topic.lower() in k.lower() or k.lower() in topic.lower()),
            None,
        )

    chosen: list[dict[str, Any]] = []
    if matched_key:
        for item in LOCAL_QUESTION_BANK[matched_key]:
            if item["uid"] in exclude_uids or item["question"].strip().lower() in exclude_prompts:
                continue
            chosen.append(
                {
                    "question_uid": item["uid"],
                    "question": item["question"],
                    "options": item["options"],
                    "correct_index": item["correct_index"],
                    "explanation": item["explanation"],
                    "topic": topic,
                    "difficulty": item["difficulty"],
                }
            )
            if len(chosen) >= count:
                break

    if len(chosen) < count:
        needed = count - len(chosen)
        chosen.extend(_build_generic_topic_questions(topic, subject, needed, offset=len(exclude_uids)))
    return chosen[:count]


def _sanitize_questions_for_client(questions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Never expose correct_index or explanation before submission."""
    return [
        {
            "question_uid": q["question_uid"],
            "question": q["question"],
            "options": q["options"],
            "topic": q.get("topic"),
            "difficulty": q.get("difficulty", "Medium"),
        }
        for q in questions
    ]


def generate_assessment(
    db: Session,
    student_id_str: str,
    topic: str,
    quiz_type: str = "diagnostic",
    exam_id: Optional[int] = None,
    diagnostic_id: Optional[int] = None,
) -> dict[str, Any]:
    student = db.query(Student).filter(Student.student_id == student_id_str).first()
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id_str}' not found.")

    count = 3 if quiz_type == "diagnostic" else 5

    subject = "Operating Systems"
    if exam_id:
        exam = db.query(Exam).filter(Exam.id == exam_id).first()
        if exam:
            subject = exam.subject
    else:
        q = db.query(Question).filter(Question.topic == topic).first()
        if q and q.exam:
            subject = q.exam.subject
            exam_id = q.exam_id

    diag = None
    if diagnostic_id:
        diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    else:
        diag = (
            db.query(Diagnostic)
            .filter(Diagnostic.student_id == student.id, Diagnostic.topic == topic)
            .order_by(Diagnostic.created_at.desc())
            .first()
        )
        if diag:
            diagnostic_id = diag.id

    # Gather previously seen questions on this topic so recovery test NEVER repeats diagnostic questions
    prior_quizzes = (
        db.query(Quiz)
        .filter(Quiz.student_id == student.id, Quiz.topic == topic)
        .all()
    )
    exclude_uids: set[str] = set()
    exclude_prompts: set[str] = set()
    for pq in prior_quizzes:
        try:
            for item in json.loads(pq.questions_json):
                if item.get("question_uid"):
                    exclude_uids.add(str(item["question_uid"]))
                if item.get("question"):
                    exclude_prompts.add(str(item["question"]).strip().lower())
        except Exception:
            pass

    ai_questions, ai_source = generate_quiz_with_ai(
        subject=subject,
        topic=topic,
        count=count,
        quiz_type=quiz_type,
        suspected_cause=diag.suspected_cause if diag else None,
        exclude_questions=list(exclude_prompts),
    )

    if ai_questions:
        questions = ai_questions
        source = ai_source
    else:
        questions = _select_local_questions(
            topic=topic,
            subject=subject,
            count=count,
            exclude_uids=exclude_uids,
            exclude_prompts=exclude_prompts,
        )
        source = "local_bank"

    quiz = Quiz(
        student_id=student.id,
        exam_id=exam_id,
        diagnostic_id=diagnostic_id,
        topic=topic,
        quiz_type=quiz_type,
        questions_json=json.dumps(questions),
        source=source,
    )
    db.add(quiz)
    db.commit()
    db.refresh(quiz)

    return {
        "quiz_id": quiz.id,
        "student_id": student.student_id,
        "topic": quiz.topic,
        "quiz_type": quiz.quiz_type,
        "source": quiz.source,
        "question_count": len(questions),
        "questions": _sanitize_questions_for_client(questions),
        "created_at": quiz.created_at,
    }


def submit_assessment(
    db: Session,
    quiz_id: int,
    answers: list[dict[str, Any]],
) -> dict[str, Any]:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail=f"Assessment {quiz_id} not found.")

    questions: list[dict[str, Any]] = json.loads(quiz.questions_json)
    answer_map = {a["question_uid"]: a["selected_option"] for a in answers}

    if len(answer_map) < len(questions):
        raise HTTPException(
            status_code=400,
            detail="Please answer all questions before submitting the assessment.",
        )

    score = 0
    total_marks = len(questions)
    breakdown = []

    for q in questions:
        uid = q["question_uid"]
        selected = answer_map.get(uid)
        if selected is None or not isinstance(selected, int) or not (0 <= selected < len(q["options"])):
            raise HTTPException(status_code=400, detail=f"Invalid option selected for question '{uid}'.")
        is_correct = selected == q["correct_index"]
        if is_correct:
            score += 1
        breakdown.append(
            {
                "question_uid": uid,
                "question": q["question"],
                "options": q["options"],
                "selected_option": selected,
                "correct_option": q["correct_index"],
                "is_correct": is_correct,
                "explanation": q["explanation"],
                "difficulty": q.get("difficulty", "Medium"),
            }
        )

    attempt = QuizAttempt(
        quiz_id=quiz.id,
        score=score,
        total_marks=total_marks,
        submitted_answers=json.dumps(answer_map),
        completed_at=datetime.now(timezone.utc),
    )
    db.add(attempt)

    percentage = round((score / total_marks) * 100.0, 1) if total_marks > 0 else 0.0
    diagnostic_update = None

    # Update / refine diagnostic status if this was a diagnostic micro-assessment
    diag = None
    if quiz.diagnostic_id:
        diag = db.query(Diagnostic).filter(Diagnostic.id == quiz.diagnostic_id).first()
    if not diag:
        diag = (
            db.query(Diagnostic)
            .filter(Diagnostic.student_id == quiz.student_id, Diagnostic.topic == quiz.topic)
            .order_by(Diagnostic.created_at.desc())
            .first()
        )

    if quiz.quiz_type == "diagnostic" and diag:
        if percentage >= 66.7:
            diag.status = "refined"
            diag.recommended_action = (
                f"Micro-assessment check ({score}/{total_marks} = {percentage:.0f}%) indicates solid foundational grasp of {quiz.topic}. "
                f"Exam mark loss likely reflects pacing, exam-time application slips, or question framing rather than a core concept gap."
            )
            diagnostic_update = "Diagnosis refined: foundational concepts appear intact; focus on exam application & pacing."
        else:
            diag.status = "validated"
            diag.recommended_action = (
                f"Micro-assessment ({score}/{total_marks} = {percentage:.0f}%) supports the probable gap in {quiz.topic}. "
                f"Start a 4-day targeted recovery plan to rebuild core concepts before re-testing."
            )
            diagnostic_update = "Diagnosis validated: targeted recovery plan recommended."

    comparison = None
    recommendation = None
    if quiz.quiz_type == "recovery":
        # Find latest completed initial diagnostic attempt on the same topic
        diag_attempt = (
            db.query(QuizAttempt)
            .join(Quiz, QuizAttempt.quiz_id == Quiz.id)
            .filter(
                Quiz.student_id == quiz.student_id,
                Quiz.topic == quiz.topic,
                Quiz.quiz_type == "diagnostic",
            )
            .order_by(QuizAttempt.completed_at.desc())
            .first()
        )
        if diag_attempt and diag_attempt.total_marks > 0:
            initial_pct = round((diag_attempt.score / diag_attempt.total_marks) * 100.0, 1)
            improvement_pp = round(percentage - initial_pct, 1)
            comparison = {
                "initial_score": diag_attempt.score,
                "initial_total": diag_attempt.total_marks,
                "initial_percentage": initial_pct,
                "recovery_score": score,
                "recovery_total": total_marks,
                "recovery_percentage": percentage,
                "improvement_percentage_points": improvement_pp,
            }
        else:
            comparison = {
                "initial_score": None,
                "initial_total": None,
                "initial_percentage": None,
                "recovery_score": score,
                "recovery_total": total_marks,
                "recovery_percentage": percentage,
                "improvement_percentage_points": None,
            }

        if percentage >= 80.0:
            if diag:
                diag.status = "resolved"
            recommendation = f"Strong recovery demonstrated in {quiz.topic} ({percentage:.0f}%). Keep this topic warm with a quick weekly review."
        elif percentage >= 60.0:
            recommendation = f"Moderate progress in {quiz.topic} ({percentage:.0f}%). Review the missed explanations below before moving on."
        else:
            recommendation = (
                f"Recovery score in {quiz.topic} is still low ({percentage:.0f}%). "
                f"We recommend revisiting the recovery tasks and practicing additional worked examples before re-testing."
            )

    db.commit()
    db.refresh(attempt)

    return {
        "attempt_id": attempt.id,
        "quiz_id": quiz.id,
        "topic": quiz.topic,
        "quiz_type": quiz.quiz_type,
        "score": score,
        "total_marks": total_marks,
        "percentage": percentage,
        "diagnostic_update": diagnostic_update,
        "comparison": comparison,
        "recommendation": recommendation,
        "breakdown": breakdown,
        "completed_at": attempt.completed_at,
    }


def get_assessment_results(db: Session, quiz_id: int) -> dict[str, Any]:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail=f"Assessment {quiz_id} not found.")
    attempt = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.quiz_id == quiz.id)
        .order_by(QuizAttempt.completed_at.desc())
        .first()
    )
    if not attempt:
        return {
            "quiz_id": quiz.id,
            "topic": quiz.topic,
            "quiz_type": quiz.quiz_type,
            "status": "pending",
            "questions": _sanitize_questions_for_client(json.loads(quiz.questions_json)),
        }

    questions = json.loads(quiz.questions_json)
    submitted = json.loads(attempt.submitted_answers)
    breakdown = []
    for q in questions:
        uid = q["question_uid"]
        sel = submitted.get(uid)
        breakdown.append(
            {
                "question_uid": uid,
                "question": q["question"],
                "options": q["options"],
                "selected_option": sel,
                "correct_option": q["correct_index"],
                "is_correct": sel == q["correct_index"],
                "explanation": q["explanation"],
                "difficulty": q.get("difficulty", "Medium"),
            }
        )
    pct = round((attempt.score / attempt.total_marks) * 100.0, 1) if attempt.total_marks > 0 else 0.0
    return {
        "attempt_id": attempt.id,
        "quiz_id": quiz.id,
        "topic": quiz.topic,
        "quiz_type": quiz.quiz_type,
        "status": "completed",
        "score": attempt.score,
        "total_marks": attempt.total_marks,
        "percentage": pct,
        "breakdown": breakdown,
        "completed_at": attempt.completed_at,
    }
