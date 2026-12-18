globalThis.process ??= {};
globalThis.process.env ??= {};
import { n as isProdHostname } from "./lockdown_e6-Xhz1B.mjs";
// src/lib/catalogue-leaves.ts
/**
* Every leaf in a copy table with its value, addressed by the dotted path the
* i18n guards report: `errors.NO_STUDENTS`, `themes.animals[3]`,
* `howToSteps[1]`.
*
* The one walk over a catalogue's shape. Seven private copies had grown across
* the suites by #136, and they disagreed: one never entered arrays, another
* spelled a position `a.0`. Which copy a guard reached for decided what it
* could see -- #80's failure with directory walks, in a second medium -- so
* the walk lives here, and `catalogue-leaves.test.ts` pins what it reads.
*
* An empty object or array contributes nothing. A caller that asserts absence
* over the result proves it non-empty first (`nonEmpty`), because a walk that
* returns `[]` satisfies every such assertion while reading nothing (#84).
*/
function catalogueLeaves(table, path = "") {
	if (Array.isArray(table)) return table.flatMap((value, index) => catalogueLeaves(value, `${path}[${index}]`));
	if (table && typeof table === "object") return Object.entries(table).flatMap(([key, value]) => catalogueLeaves(value, path ? `${path}.${key}` : key));
	return [[path, table]];
}
/** The privacy page in every language it is written in (#1082). */
var PRIVACY = {
	en: {
		title: "Privacy — Shyden",
		description: "What shyden.co.uk keeps about visitors, why, and for how long.",
		heading: "Privacy",
		updated: "Last updated 22 November 2026.",
		lead: [{
			kind: "p",
			parts: ["This page explains what shyden.co.uk keeps about visitors, why, and for how long. The site is run by Shyden Labs, from Indonesia, and Shyden Labs is responsible for the data described here."]
		}, {
			kind: "p",
			parts: [
				"This page is also available in ",
				{
					text: "Indonesian",
					href: "/id/privacy/"
				},
				". For residents of Indonesia, the Indonesian text governs; for everyone else, this English text governs."
			]
		}],
		sections: [
			{
				heading: "In short",
				blocks: [{
					kind: "ul",
					items: [
						["No cookies, no analytics, no advertising and no tracking."],
						["No accounts. Nothing asks for a name or an email address, except the support form."],
						["The Classroom Group Creator never stores or sends a class list."]
					]
				}]
			},
			{
				heading: "Translation reports",
				blocks: [{
					kind: "p",
					parts: ["Pages in Indonesian, Chinese, Vietnamese and Thai have a form for reporting a translation mistake. A report keeps the words quoted, the suggested wording, the optional note, the page and language it came from, and the time it arrived. It keeps no name, email address or internet address, so please don't put personal details in the note."]
				}, {
					kind: "p",
					parts: ["Reports are deleted after about a year: once a report's year is up, it is deleted when the next report arrives."]
				}]
			},
			{
				heading: "The daily limit on reports",
				blocks: [{
					kind: "p",
					parts: ["To stop the form being flooded, each internet connection can send only a limited number of reports a day. To count them, the site turns the connection's address and the date into a code that cannot be turned back into the address without a secret key. The address itself is never stored, and each day's counts are deleted when the first report of a later day arrives."]
				}]
			},
			{
				heading: "The support form",
				blocks: [{
					kind: "p",
					parts: [
						"The ",
						{
							text: "support page",
							href: "/support"
						},
						" uses ShyDesk, the support service Shyden Labs runs for all its products. The form asks for an email address, a subject, a category and a message, and can take photos and short videos."
					]
				}, {
					kind: "ul",
					items: [
						["The message, its replies and the email address are kept until a year after the conversation is closed. Photos and videos are deleted 30 days after it is closed. If it is reopened, the clock stops. Anything covered by a legal obligation to preserve it, or reported to the authorities, is kept for as long as that obligation lasts."],
						["Your internet address is checked by Cloudflare Turnstile, which keeps automated spam out, and is used to count requests so that no one can flood the form. Those counts are deleted within about an hour."],
						["Replies are announced by email. That email holds only the product's name and a private link to the conversation, never the message itself. It is sent through Sparked Host's mail server in France."],
						["Anyone who has the private link can read the whole conversation and reply, so keep it to yourself."]
					]
				}]
			},
			{
				heading: "Hosting and request records",
				blocks: [{
					kind: "p",
					parts: [
						"The site and ShyDesk run on Cloudflare, which stores the reports, the counts and the support conversations. ShyDesk's data is kept in Cloudflare's Asia-Pacific region. Cloudflare handles every request to either one and keeps its own records of them, under ",
						{
							text: "Cloudflare's privacy policy",
							href: "https://www.cloudflare.com/privacypolicy/"
						},
						". ShyDesk's own request records, which include your internet address, your browser and an approximate location, are kept for 3 days."
					]
				}]
			},
			{
				heading: "Kept in your browser only",
				blocks: [{
					kind: "p",
					parts: ["A few choices are saved in your browser, on your device, and are never sent anywhere: the light or dark theme, and on the Classroom Group Creator whether its instructions are open and whether sound is on. Clearing this site's data in your browser removes them."]
				}, {
					kind: "p",
					parts: ["A class list stays in the open page and in any file you save from it. It is never sent to the site or stored by it."]
				}]
			},
			{
				heading: "Why this data is used",
				blocks: [{
					kind: "p",
					parts: ["Reports are used only to correct translations, and the support form only to answer you. The counts and records are used only to keep the site and the form working and to prevent abuse. All of it rests on legitimate interest, under Article 20(2)(f) of Indonesia's Personal Data Protection Law (UU 27/2022), and none of it is sold or shared for advertising."]
				}]
			},
			{
				heading: "Other sites",
				blocks: [{
					kind: "p",
					parts: ["Links to ShyTalk, Yawelo Idle and other sites lead to services with their own privacy pages."]
				}]
			},
			{
				heading: "Your rights",
				blocks: [{
					kind: "p",
					parts: [
						"You can ask what is held about you, and ask for it to be corrected or deleted, or object to its use. A translation report holds nothing that identifies who sent it, so it can only be found by its words: quote them. Send any request through the ",
						{
							text: "support page",
							href: "/support"
						},
						". You can also complain to the data protection authority where you live."
					]
				}]
			},
			{
				heading: "Changes",
				blocks: [{
					kind: "p",
					parts: ["Changes to this page are posted here, with a new date, before they take effect."]
				}]
			}
		]
	},
	id: {
		title: "Privasi — Shyden",
		description: "Apa yang disimpan shyden.co.uk tentang pengunjung, mengapa, dan berapa lama.",
		heading: "Privasi",
		updated: "Terakhir diperbarui 22 November 2026.",
		lead: [{
			kind: "p",
			parts: ["Halaman ini menjelaskan apa yang disimpan shyden.co.uk tentang pengunjung, mengapa, dan berapa lama. Situs ini dijalankan oleh Shyden Labs dari Indonesia, dan Shyden Labs bertanggung jawab atas data yang dijelaskan di sini."]
		}, {
			kind: "p",
			parts: [
				"Halaman ini juga tersedia dalam ",
				{
					text: "bahasa Inggris",
					href: "/privacy/"
				},
				". Bagi penduduk Indonesia, teks bahasa Indonesia ini yang berlaku; bagi semua orang lainnya, teks bahasa Inggris yang berlaku."
			]
		}],
		sections: [
			{
				heading: "Singkatnya",
				blocks: [{
					kind: "ul",
					items: [
						["Tanpa cookie, tanpa analitik, tanpa iklan, dan tanpa pelacakan."],
						["Tanpa akun. Tidak ada yang meminta nama atau alamat email, kecuali formulir dukungan."],
						["Pembuat Kelompok Kelas tidak pernah menyimpan atau mengirim daftar kelas."]
					]
				}]
			},
			{
				heading: "Laporan terjemahan",
				blocks: [{
					kind: "p",
					parts: ["Halaman dalam bahasa Indonesia, Mandarin, Vietnam, dan Thai memiliki formulir untuk melaporkan kesalahan terjemahan. Sebuah laporan menyimpan kata-kata yang dikutip, usulan kata-kata, catatan opsional, halaman dan bahasa asalnya, serta waktu laporan itu tiba. Laporan tidak menyimpan nama, alamat email, atau alamat internet, jadi mohon jangan menuliskan data pribadi di catatan."]
				}, {
					kind: "p",
					parts: ["Laporan dihapus setelah sekitar satu tahun: begitu sebuah laporan berumur satu tahun, laporan itu dihapus saat laporan berikutnya tiba."]
				}]
			},
			{
				heading: "Batas harian laporan",
				blocks: [{
					kind: "p",
					parts: ["Agar formulir tidak dibanjiri, setiap sambungan internet hanya dapat mengirim sejumlah laporan terbatas per hari. Untuk menghitungnya, situs mengubah alamat sambungan dan tanggal menjadi sebuah kode yang, tanpa kunci rahasia, tidak dapat diurai kembali menjadi alamat tersebut. Alamat itu sendiri tidak pernah disimpan, dan hitungan setiap hari dihapus saat laporan pertama dari hari yang lebih baru tiba."]
				}]
			},
			{
				heading: "Formulir dukungan",
				blocks: [{
					kind: "p",
					parts: [{
						text: "Halaman dukungan",
						href: "/id/support"
					}, " menggunakan ShyDesk, layanan dukungan yang dijalankan Shyden Labs untuk semua produknya. Formulir ini meminta alamat email, subjek, kategori, dan pesan, serta dapat menerima foto dan video pendek."]
				}, {
					kind: "ul",
					items: [
						["Pesan, balasannya, dan alamat email disimpan hingga satu tahun setelah percakapan ditutup. Foto dan video dihapus 30 hari setelah percakapan ditutup. Jika percakapan dibuka kembali, hitungan waktunya berhenti berjalan. Apa pun yang tercakup oleh kewajiban hukum untuk menyimpannya, atau yang dilaporkan kepada pihak berwenang, disimpan selama kewajiban itu berlaku."],
						["Alamat internet Anda diperiksa oleh Cloudflare Turnstile, yang mencegah spam otomatis, dan digunakan untuk menghitung permintaan agar tidak ada yang dapat membanjiri formulir. Hitungan tersebut dihapus dalam waktu sekitar satu jam."],
						["Balasan diberitahukan melalui email. Email itu hanya berisi nama produk dan tautan pribadi ke percakapan, tidak pernah isi pesannya. Email dikirim melalui server email Sparked Host di Prancis."],
						["Siapa pun yang memiliki tautan pribadi itu dapat membaca seluruh percakapan dan membalasnya, jadi jangan bagikan tautan itu kepada orang lain."]
					]
				}]
			},
			{
				heading: "Hosting dan catatan permintaan",
				blocks: [{
					kind: "p",
					parts: [
						"Situs dan ShyDesk berjalan di Cloudflare, yang menyimpan laporan, hitungan, dan percakapan dukungan. Data ShyDesk disimpan di wilayah Asia-Pasifik Cloudflare. Cloudflare menangani setiap permintaan ke keduanya dan menyimpan catatannya sendiri tentang permintaan tersebut, berdasarkan ",
						{
							text: "kebijakan privasi Cloudflare",
							href: "https://www.cloudflare.com/privacypolicy/"
						},
						". Catatan permintaan milik ShyDesk sendiri, yang mencakup alamat internet Anda, peramban Anda, dan perkiraan lokasi, disimpan selama 3 hari."
					]
				}]
			},
			{
				heading: "Hanya disimpan di peramban Anda",
				blocks: [{
					kind: "p",
					parts: ["Beberapa pilihan disimpan di peramban Anda, di perangkat Anda, dan tidak pernah dikirim ke mana pun: tema terang atau gelap, dan pada Pembuat Kelompok Kelas, apakah petunjuknya terbuka dan apakah suara aktif. Menghapus data situs ini di peramban Anda akan menghapus pilihan tersebut."]
				}, {
					kind: "p",
					parts: ["Daftar kelas tetap berada di halaman yang terbuka dan di file apa pun yang Anda simpan darinya. Daftar itu tidak pernah dikirim ke situs atau disimpan olehnya."]
				}]
			},
			{
				heading: "Mengapa data ini digunakan",
				blocks: [{
					kind: "p",
					parts: ["Laporan hanya digunakan untuk memperbaiki terjemahan, dan formulir dukungan hanya untuk menjawab Anda. Hitungan dan catatan hanya digunakan agar situs dan formulir tetap berfungsi dan untuk mencegah penyalahgunaan. Semuanya didasarkan pada kepentingan yang sah, berdasarkan Pasal 20 ayat (2) huruf f Undang-Undang Pelindungan Data Pribadi Indonesia (UU 27/2022), dan tidak ada yang dijual atau dibagikan untuk iklan."]
				}]
			},
			{
				heading: "Situs lain",
				blocks: [{
					kind: "p",
					parts: ["Tautan ke ShyTalk, Yawelo Idle, dan situs lain mengarah ke layanan yang memiliki halaman privasinya sendiri."]
				}]
			},
			{
				heading: "Hak Anda",
				blocks: [{
					kind: "p",
					parts: [
						"Anda dapat menanyakan apa yang disimpan tentang Anda, meminta agar data itu diperbaiki atau dihapus, atau menolak penggunaannya. Laporan terjemahan tidak menyimpan apa pun yang mengidentifikasi pengirimnya, sehingga laporan itu hanya dapat ditemukan dari kata-katanya: kutip kata-kata itu. Kirim permintaan apa pun melalui ",
						{
							text: "halaman dukungan",
							href: "/id/support"
						},
						". Anda juga dapat mengajukan pengaduan kepada otoritas pelindungan data di tempat Anda tinggal."
					]
				}]
			},
			{
				heading: "Perubahan",
				blocks: [{
					kind: "p",
					parts: ["Perubahan pada halaman ini diumumkan di sini, dengan tanggal baru, sebelum berlaku."]
				}]
			}
		]
	}
};
var words = (run) => run.map((part) => typeof part === "string" ? part : part.text).join("");
/**
* What a reader sees of each paragraph and list item, in order: the lines
* the page must show, and the lines no translation store may hold.
*/
function legalTexts(doc) {
	return [...doc.lead, ...doc.sections.flatMap((s) => s.blocks)].flatMap((block) => block.kind === "p" ? [words(block.parts)] : block.items.map(words));
}
// src/lib/i18n/en.ts
var en = {
	title: "Classroom Group Creator",
	description: "Split your class into groups instantly — in your browser, with nothing sent anywhere.",
	heading: "Classroom Group Creator",
	lead: "Built for teachers, by Shyden. Splitting a class fairly takes time you do not have, and doing it by hand invites an argument about favourites. This does it in one press — free, with no sign-up, and with nothing about your class ever leaving your browser.",
	privacy: "Everything happens in your browser. No class list ever leaves this page.",
	howToHeading: "How to use",
	howToWhat: "Tell it how big your class is and how many students you want per group. It shuffles and deals everyone out, and no group ends up smaller than you asked for unless the whole class is.",
	howToSteps: [
		"Say how many students are in your class.",
		"Choose how to split them.",
		"Press Make Groups."
	],
	classLabel: "Class (optional)",
	studentsLabel: "Number of students",
	studentsHelp: "Students are anonymous and numbered — Student 1, Student 2, and so on.",
	studentsLockedReason: "Set by your list. Add or remove students in Student details to change it.",
	absentNumbersLabel: "Student numbers",
	keepTogetherLabel: "Keep together",
	keepApartLabel: "Keep apart",
	absentNumbersHelp: "The student numbers of anyone absent, separated by commas.",
	pairNumbersHelp: "A comma joins a pair; a semicolon starts another — 3,9; 14,15.",
	numbersLockedReason: "Set by your list. Mark absences and pairings in Student details to change them.",
	numbersNotWholeMessage: "\"{text}\" is not a whole number. Type register numbers from 1 to {count}.",
	numbersAboveCountMessage: "There is no number {text}. You have {count} students.",
	numbersAboveMaximumMessage: "There is no number {text}. This page goes up to {max} students.",
	numbersDuplicateMessage: "Number {text} is listed twice. Each number belongs in one place.",
	numbersLonelySetMessage: "A pair needs at least two numbers, and {text} is on its own.",
	numbersTooManySetsMessage: "That is more pairs than this page can hold. {text} is one too many.",
	numbersNoCountMessage: "Fill in the number of students first.",
	groupedNote: "{grouped} of {typed} grouped — {absent, plural, one {number {absent} is} other {numbers {absent} are}} absent.",
	modeLabel: "Split by",
	modePerGroup: "Students per group",
	modeGroupCount: "Number of groups",
	groupSizeLabel: "Students in each group",
	groupCountLabel: "How many groups",
	sexMixLabel: "Mix boys and girls evenly",
	sexSeparateLabel: "Keep boys and girls separate",
	sexWhyNoList: "Add your students in Student details and set M or F for each to use these.",
	sexWhyUnset: "{unset} of the {grouped} {grouped, plural, one {student} other {students}} being grouped {unset, plural, one {has} other {have}} no sex set. Open Student details and set M or F for them to use these.",
	sexWhyReturning: "{who} is back and has no sex set. These options need one for every student being grouped.",
	leftoversLabel: "If students are left over",
	leftoversSpread: "Share them out evenly",
	leftoversBunch: "Put them all in one group",
	leftoversHelp: "Either way, no group is smaller than the size you chose unless the whole class is.",
	soundOn: "Sound on",
	soundOff: "Sound off",
	speedLabel: "Speed",
	speedNormal: "Normal",
	speedFast: "Fast",
	speedSkip: "Skip the animation",
	sectionStudentsHeading: "Student details",
	sectionGroupingHeading: "Grouping options",
	sectionImportExportHeading: "Import / export",
	sectionSoundHeading: "Sound and animation",
	rosterColNumber: "#",
	rosterColName: "Name",
	rosterColSex: "Sex",
	rosterColAbsent: "Absent",
	rosterColTogether: "Together",
	rosterColApart: "Apart",
	rosterUnset: "—",
	rosterSexMale: "M",
	rosterSexFemale: "F",
	rosterAddStudent: "+ Add student",
	rosterAddSeveral: "+ Add several…",
	rosterHowMany: "How many to add?",
	rosterAddConfirm: "Add",
	rosterAbsentPill: "absent",
	rosterAbsentConsequence: "Students marked absent are not included when groups are made.",
	rosterCountLine: "{total} {total, plural, one {student} other {students}} · {here} here · {absent} absent",
	rosterDuplicateMessage: "Number {number} is already used by {name}. Every student needs their own.",
	rosterNoSexMessage: "{names} still {names, plural, one {needs} other {need}} M or F. Every student needs one before you can make groups.",
	rosterClashMessage: "{names} are kept together, so they cannot also be kept apart.",
	rosterGapWarning: "Your class list looks incomplete. {missing, plural, one {Number {missing} is} other {Numbers {missing} are}} missing. That is fine if those children have left — open Student details to check.",
	rosterOpenRefusedMessage: "Student details holds up to {max} students. Lower the number to list this class individually.",
	rosterAtLimitMessage: "Student details holds up to {max} students. Remove a student to add another.",
	rosterRoomMessage: "There is room for {room} more {room, plural, one {student} other {students}}.",
	rosterRemove: "Remove",
	rosterClearAll: "Clear all",
	stateNoneAdded: "none added",
	stateNamed: "{n} named",
	stateAbsent: "{n} absent",
	stateTogether: "{n} together",
	stateApart: "{n} apart",
	stateAdded: "{n} added",
	stateNone: "none",
	stateMixed: "mixed by sex",
	stateSeparated: "separated by sex",
	stateBunched: "leftovers in one group",
	stateNothingToSave: "nothing to save yet",
	stateUnsaved: "unsaved changes — export to keep them",
	makeGroups: "Make Groups",
	again: "Shuffle again",
	needsJs: "This tool needs JavaScript enabled.",
	resultsHeading: "Your groups",
	resultsHeadingNamed: "{className} — your groups",
	resultsSummary: "{groups} {groups, plural, one {group} other {groups}} from {students} {students, plural, one {student} other {students}}.",
	groupLabel: "Group {n}",
	studentNumber: "Student {n}",
	staleMode: "These groups are out of date — the group size changed.",
	staleLeftovers: "These groups are out of date — the leftovers choice changed.",
	staleSexMode: "These groups are out of date — how boys and girls are grouped changed.",
	staleRoster: "These groups are out of date — the class list changed.",
	csvProblemEmptyFile: "This file is empty.",
	csvProblemUnreadable: "That file could not be read. Try choosing it again.",
	csvProblemNoNumberColumn: "This file has no number column. Every student needs one.",
	csvProblemNumberBlank: "Row {row} — number is blank. Every student needs one.",
	csvProblemNumberNotWhole: "Row {row} — number '{value}' is not a whole number.",
	csvProblemNumberTooLow: "Row {row} — number '{value}' is too low. Numbers start at 1.",
	csvProblemDuplicateNumber: "Row {row} — number {value} is already used by row {firstRow}.",
	csvProblemSex: "Row {row} — sex '{value}' is not understood. Use {accepted}, or leave blank.",
	csvProblemAbsent: "Row {row} — absent '{value}' is not understood. Use {accepted}, or leave blank.",
	csvProblemLetter: "Row {row} — {column} '{value}' is not a single letter.",
	csvProblemTooMany: "This file has {found} students. Student details holds up to {max}.",
	csvWrongLanguage: "This looks like a {language} class list. Open the {version} version of this page to import it.",
	csvLanguageName: {
		en: "English",
		id: "Bahasa Indonesia",
		zh: "Chinese",
		vi: "Vietnamese",
		th: "Thai"
	},
	csvLanguageVersion: {
		en: "English",
		id: "Indonesian",
		zh: "Chinese",
		vi: "Vietnamese",
		th: "Thai"
	},
	ioExportClassList: "Export class list",
	ioExportGroups: "Export groups",
	ioDownloadTemplate: "Download template",
	ioImportLabel: "Import a class list",
	ioProblemsHeading: "This file was not imported:",
	ioReplaceWarning: "This will replace your current class list — {total} {total, plural, one {student} other {students}}, {named} named.",
	ioReplaceConfirm: "Replace it",
	ioReplaceCancel: "Keep the current list",
	ioImported: "Imported {total} {total, plural, one {student} other {students}}.",
	ioBothLanguages: "Also export in another language",
	ioBothLanguagesHint: "Your file saves now, in this language. A second tab opens in the language you pick, with the same class list, for you to check and save there. Nothing is stored and nothing is sent anywhere.",
	ioHandoverBlocked: "The second tab could not be opened. Your class list is still here — allow pop-ups and try again.",
	ioHandoverTimedOut: "The second tab never asked for the class list. Your class list is still here — close that tab and try again.",
	ioHandoverNotOffered: "No class list arrived. Go back to the other tab and try again.",
	ioHandoverSent: "Your class list is now open in {language}.",
	printOpen: "Print",
	printHeading: "Print",
	printWhat: "What to print",
	printWhatClassList: "Class list",
	printWhatGroups: "Group results",
	printWhatBoth: "Both",
	printOnTheClassList: "On the class list",
	printShowAbsent: "Show students who are absent",
	printShowLetters: "Show sex and the together/apart letters",
	printIncludeAvatars: "Include avatars",
	printCancel: "Cancel",
	printConfirm: "Print",
	printClassListHeading: "Class list",
	printGroupsHeading: "Groups",
	printedOn: "Printed {on}",
	printHereToday: "{here} {here, plural, one {student} other {students}} here today · {absent} absent",
	boardOpen: "Full screen",
	boardExit: "Exit full screen",
	boardShuffle: "Shuffle again",
	boardWaiting: "Waiting to be grouped",
	boardAbsentNote: "{absent, plural, one {Number {absent} is} other {Numbers {absent} are}} absent.",
	staleRefuseExport: "These groups are out of date. Shuffle again before saving them.",
	staleRefusePrint: "These groups are out of date. Shuffle again before printing them.",
	errors: {
		NO_STUDENTS: "Add some students, or make sure at least one of them is not marked absent.",
		TOO_MANY_STUDENTS: "That is more students than this tool will take. The most is {max}.",
		DUPLICATE_NUMBER: "Student number {number} is used twice. Give each student their own number.",
		INVALID_GROUP_SIZE: "Each group needs at least 1 student.",
		INVALID_GROUP_COUNT: "You need at least 1 group.",
		TOO_MANY_GROUPS: "There are not enough students for that many groups. The most you can have is {max}.",
		TOGETHER_APART_CLASH: "{names} are marked to stay together and to be kept apart from each other at the same time. Remove the together letter or the apart letter from one of them.",
		TOGETHER_UNIT_TOO_LARGE: "The letter \"{letter}\" has {unit} students, but the largest group here only holds {groupSize}. Make the groups bigger, or give the letter \"{letter}\" to fewer students.",
		TOGETHER_NO_ARRANGEMENT: "There is no way to fit your class into {groupsTried} {groupsTried, plural, one {group} other {groups}} while keeping everyone together who needs to be. Make the groups bigger, or give each letter to fewer students.",
		TOGETHER_SEARCH_GAVE_UP: "There are too many together-letters here to work through. Try using fewer letters, or make the groups bigger.",
		KEEP_APART_IMPOSSIBLE: "{names} {howMany, select, two {both need} other {all need}} to be kept apart from each other, so you would need at least {groupsNeeded} groups. Either make more groups or remove one of the rules.",
		KEEP_APART_NO_ARRANGEMENT: "There is no way to fit your class into {groupsTried} {groupsTried, plural, one {group} other {groups}} while keeping everyone apart who needs to be. Either make more groups or remove one of the rules.",
		KEEP_APART_SEARCH_GAVE_UP: "There are too many keep-apart rules here to work through. Try removing some of them.",
		BOTH_RULES_NO_ARRANGEMENT: "There is no way to fit your class into {groupsTried} {groupsTried, plural, one {group} other {groups}} while satisfying every together-letter and every apart-letter at once. The search cannot tell which kind of rule is the problem, so try either remedy: make the groups bigger or give a together-letter to fewer students, or make more groups or remove one of the apart-rules.",
		BOTH_RULES_SEARCH_GAVE_UP: "There are too many together- and apart-letters here to work through at once. Try using fewer letters of either kind, or make the groups bigger.",
		SEX_NEEDS_ALL_SET: "{names} {names, plural, one {has} other {have}} no sex set, so this mode cannot run until every student does. Set a sex for {names, plural, one {them} other {each of them}}, or turn it off.",
		SEX_SEPARATE_SPLITS_UNIT: "{names} are marked to stay together, but {howMany, select, two {are not the same sex} other {are not all the same sex}}, so they cannot form a single-sex group. Remove the together letter from one of them, or turn this mode off.",
		SEX_SEPARATE_IMPOSSIBLE: "Boys and girls cannot be kept in separate groups across {groupsRequested} {groupsRequested, plural, one {group} other {groups}} while also satisfying your other rules. The search cannot tell which rule is the problem, so try either remedy: ask for a different number of groups, or turn this mode off.",
		SEX_SEPARATE_SEARCH_GAVE_UP: "There are too many together- and apart-letters here to work through while also keeping boys and girls in separate groups. Try using fewer letters, or turn this mode off."
	},
	warnings: {
		SEX_SPILLOVER: "{sex, select, M {{names} {names, plural, one {has} other {have}} joined a group of girls because there were not enough boys to make a group of their own. That is simply how the numbers divided, not a mistake to fix.} other {{names} {names, plural, one {has} other {have}} joined a group of boys because there were not enough girls to make a group of their own. That is simply how the numbers divided, not a mistake to fix.}}",
		SEX_BOTH_TOO_SMALL: "{names} were placed in one combined group because there were not enough of either sex to make a group of their own. That is simply how the numbers divided, not a mistake to fix."
	}
};
// src/lib/i18n/id.ts
/**
* Bahasa Indonesia.
*
* Typed as `Catalogue`, so this file cannot compile while a key is missing or
* renamed — the guarantee that the Indonesian page never quietly serves an
* English sentence.
*/
var id = {
	title: "Pembuat Kelompok Kelas",
	description: "Bagi kelas Anda menjadi kelompok secara instan — langsung di peramban, tanpa mengirim data ke mana pun.",
	heading: "Pembuat Kelompok Kelas",
	lead: "Dibuat untuk para guru, oleh Shyden. Membagi kelas dengan adil memakan waktu yang tidak Anda miliki, dan melakukannya secara manual mengundang perdebatan soal pilih kasih. Ini melakukannya dalam satu tekan — gratis, tanpa perlu mendaftar, dan tidak ada data kelas Anda yang pernah meninggalkan peramban Anda.",
	privacy: "Semuanya berjalan di peramban Anda. Daftar kelas tidak pernah keluar dari halaman ini.",
	howToHeading: "Cara menggunakan",
	howToWhat: "Masukkan jumlah siswa di kelas Anda dan berapa siswa yang Anda inginkan per kelompok. Alat ini akan mengacak dan membagikan semuanya, dan tidak ada kelompok yang jumlahnya kurang dari yang Anda tentukan, kecuali seluruh kelas memang lebih kecil.",
	howToSteps: [
		"Masukkan jumlah siswa di kelas Anda.",
		"Pilih cara membaginya.",
		"Tekan Buat Kelompok."
	],
	classLabel: "Kelas (opsional)",
	studentsLabel: "Jumlah siswa",
	studentsHelp: "Siswa bersifat anonim dan diberi nomor — Siswa 1, Siswa 2, dan seterusnya.",
	studentsLockedReason: "Ditentukan oleh daftar Anda. Tambah atau hapus siswa di Detail siswa untuk mengubahnya.",
	absentNumbersLabel: "Nomor siswa",
	keepTogetherLabel: "Selalu bersama",
	keepApartLabel: "Jangan bersama",
	absentNumbersHelp: "Nomor siswa untuk setiap siswa yang tidak hadir, dipisahkan dengan koma.",
	pairNumbersHelp: "Koma menggabungkan satu pasangan; titik koma memulai pasangan baru — 3,9; 14,15.",
	numbersLockedReason: "Ditentukan oleh daftar Anda. Tandai ketidakhadiran dan pasangan di Detail siswa untuk mengubahnya.",
	numbersNotWholeMessage: "\"{text}\" bukan bilangan bulat. Ketik nomor absen dari 1 sampai {count}.",
	numbersAboveCountMessage: "Tidak ada nomor {text}. Anda memiliki {count} siswa.",
	numbersAboveMaximumMessage: "Tidak ada nomor {text}. Halaman ini menampung hingga {max} siswa.",
	numbersDuplicateMessage: "Nomor {text} tercantum dua kali. Setiap nomor hanya boleh ada di satu tempat.",
	numbersLonelySetMessage: "Satu pasangan membutuhkan setidaknya dua nomor, dan {text} sendirian.",
	numbersTooManySetsMessage: "Pasangannya lebih banyak daripada yang dapat ditampung halaman ini. {text} melebihi batas.",
	numbersNoCountMessage: "Isi jumlah siswa terlebih dahulu.",
	groupedNote: "{grouped} dari {typed} siswa dikelompokkan — nomor {absent} tidak hadir.",
	modeLabel: "Bagi berdasarkan",
	modePerGroup: "Siswa per kelompok",
	modeGroupCount: "Jumlah kelompok",
	groupSizeLabel: "Siswa dalam setiap kelompok",
	groupCountLabel: "Berapa banyak kelompok",
	sexMixLabel: "Campur siswa laki-laki dan perempuan secara merata",
	sexSeparateLabel: "Pisahkan siswa laki-laki dan perempuan",
	sexWhyNoList: "Tambahkan siswa Anda di bagian Detail siswa dan atur L atau P untuk masing-masing agar bisa memakai opsi ini.",
	sexWhyUnset: "{unset} dari {grouped} siswa yang dikelompokkan belum memiliki jenis kelamin. Buka Detail siswa dan atur L atau P untuk mereka agar bisa memakai opsi ini.",
	sexWhyReturning: "{who} sudah hadir kembali dan belum memiliki jenis kelamin. Opsi ini memerlukannya untuk setiap siswa yang dikelompokkan.",
	leftoversLabel: "Jika ada siswa tersisa",
	leftoversSpread: "Bagikan merata",
	leftoversBunch: "Masukkan semuanya ke satu kelompok",
	leftoversHelp: "Dengan cara apa pun, tidak ada kelompok yang lebih kecil dari ukuran yang Anda pilih, kecuali seluruh kelas memang lebih kecil.",
	soundOn: "Suara aktif",
	soundOff: "Suara mati",
	speedLabel: "Kecepatan",
	speedNormal: "Normal",
	speedFast: "Cepat",
	speedSkip: "Lewati animasi",
	sectionStudentsHeading: "Detail siswa",
	sectionGroupingHeading: "Opsi pengelompokan",
	sectionImportExportHeading: "Impor / ekspor",
	sectionSoundHeading: "Suara dan animasi",
	rosterColNumber: "#",
	rosterColName: "Nama",
	rosterColSex: "Jenis kelamin",
	rosterColAbsent: "Tidak hadir",
	rosterColTogether: "Bersama",
	rosterColApart: "Terpisah",
	rosterUnset: "—",
	rosterSexMale: "L",
	rosterSexFemale: "P",
	rosterAddStudent: "+ Tambah siswa",
	rosterAddSeveral: "+ Tambah beberapa…",
	rosterHowMany: "Berapa yang ditambahkan?",
	rosterAddConfirm: "Tambah",
	rosterAbsentPill: "tidak hadir",
	rosterAbsentConsequence: "Siswa yang ditandai tidak hadir tidak disertakan saat kelompok dibuat.",
	rosterCountLine: "{total} siswa · {here} hadir · {absent} tidak hadir",
	rosterDuplicateMessage: "Nomor {number} sudah dipakai oleh {name}. Setiap siswa harus punya nomornya sendiri.",
	rosterNoSexMessage: "{names} masih perlu L atau P. Setiap siswa memerlukannya sebelum Anda dapat membuat kelompok.",
	rosterClashMessage: "{names} sudah ditandai untuk disatukan, jadi tidak bisa sekaligus dipisahkan.",
	rosterGapWarning: "Daftar kelas Anda tampak belum lengkap. Nomor {missing} belum ada. Itu wajar jika siswa tersebut sudah keluar — buka Detail siswa untuk memeriksanya.",
	rosterOpenRefusedMessage: "Detail siswa menampung hingga {max} siswa. Turunkan angkanya untuk mendaftar kelas ini satu per satu.",
	rosterAtLimitMessage: "Detail siswa menampung hingga {max} siswa. Hapus satu siswa untuk menambah yang lain.",
	rosterRoomMessage: "Masih ada ruang untuk {room} siswa lagi.",
	rosterRemove: "Hapus",
	rosterClearAll: "Hapus semua",
	stateNoneAdded: "tidak ada yang ditambahkan",
	stateNamed: "{n} diberi nama",
	stateAbsent: "{n} tidak hadir",
	stateTogether: "{n} disatukan",
	stateApart: "{n} dipisahkan",
	stateAdded: "{n} ditambahkan",
	stateNone: "tidak ada",
	stateMixed: "dicampur berdasarkan jenis kelamin",
	stateSeparated: "dipisah berdasarkan jenis kelamin",
	stateBunched: "sisa dalam satu kelompok",
	stateNothingToSave: "belum ada yang perlu disimpan",
	stateUnsaved: "perubahan belum disimpan — ekspor untuk menyimpannya",
	makeGroups: "Buat Kelompok",
	again: "Acak lagi",
	needsJs: "Alat ini memerlukan JavaScript yang aktif.",
	resultsHeading: "Kelompok Anda",
	resultsHeadingNamed: "{className} — kelompok Anda",
	resultsSummary: "{groups} kelompok dari {students} siswa.",
	groupLabel: "Kelompok {n}",
	studentNumber: "Siswa {n}",
	staleMode: "Kelompok ini sudah tidak berlaku lagi — ukuran kelompok berubah.",
	staleLeftovers: "Kelompok ini sudah tidak berlaku lagi — pilihan siswa tersisa berubah.",
	staleSexMode: "Kelompok ini sudah tidak berlaku lagi — cara pengelompokan berdasarkan jenis kelamin berubah.",
	staleRoster: "Kelompok ini sudah tidak berlaku lagi — daftar kelas berubah.",
	csvProblemEmptyFile: "Berkas ini kosong.",
	csvProblemUnreadable: "Berkas itu tidak dapat dibaca. Coba pilih lagi.",
	csvProblemNoNumberColumn: "Berkas ini tidak memiliki kolom nomor. Setiap siswa memerlukannya.",
	csvProblemNumberBlank: "Baris {row} — nomor kosong. Setiap siswa memerlukannya.",
	csvProblemNumberNotWhole: "Baris {row} — nomor '{value}' bukan bilangan bulat.",
	csvProblemNumberTooLow: "Baris {row} — nomor '{value}' terlalu kecil. Nomor dimulai dari 1.",
	csvProblemDuplicateNumber: "Baris {row} — nomor {value} sudah dipakai oleh baris {firstRow}.",
	csvProblemSex: "Baris {row} — jenis kelamin '{value}' tidak dikenali. Gunakan {accepted}, atau kosongkan.",
	csvProblemAbsent: "Baris {row} — tidak hadir '{value}' tidak dikenali. Gunakan {accepted}, atau kosongkan.",
	csvProblemLetter: "Baris {row} — {column} '{value}' bukan huruf tunggal.",
	csvProblemTooMany: "Berkas ini berisi {found} siswa. Detail siswa menampung hingga {max}.",
	csvWrongLanguage: "Ini sepertinya daftar kelas {language}. Buka halaman ini versi {version} untuk mengimpornya.",
	csvLanguageName: {
		en: "bahasa Inggris",
		id: "bahasa Indonesia",
		zh: "bahasa Mandarin",
		vi: "bahasa Vietnam",
		th: "bahasa Thai"
	},
	csvLanguageVersion: {
		en: "bahasa Inggris",
		id: "bahasa Indonesia",
		zh: "bahasa Mandarin",
		vi: "bahasa Vietnam",
		th: "bahasa Thai"
	},
	ioExportClassList: "Ekspor daftar kelas",
	ioExportGroups: "Ekspor kelompok",
	ioDownloadTemplate: "Unduh templat",
	ioImportLabel: "Impor daftar kelas",
	ioProblemsHeading: "Berkas ini tidak diimpor:",
	ioReplaceWarning: "Ini akan mengganti daftar kelas Anda saat ini — {total} siswa, {named} sudah diberi nama.",
	ioReplaceConfirm: "Ganti",
	ioReplaceCancel: "Pertahankan daftar saat ini",
	ioImported: "{total} siswa diimpor.",
	ioBothLanguages: "Ekspor juga dalam bahasa lain",
	ioBothLanguagesHint: "Berkas Anda tersimpan sekarang, dalam bahasa ini. Tab kedua akan terbuka dalam bahasa yang Anda pilih, dengan daftar kelas yang sama, untuk Anda periksa dan simpan di sana. Tidak ada yang disimpan dan tidak ada yang dikirim ke mana pun.",
	ioHandoverBlocked: "Tab kedua tidak dapat dibuka. Daftar kelas Anda masih ada di sini — izinkan pop-up lalu coba lagi.",
	ioHandoverTimedOut: "Tab kedua tidak pernah meminta daftar kelas. Daftar kelas Anda masih ada di sini — tutup tab itu lalu coba lagi.",
	ioHandoverNotOffered: "Tidak ada daftar kelas yang diterima. Kembali ke tab satunya lalu coba lagi.",
	ioHandoverSent: "Daftar kelas Anda kini terbuka dalam {language}.",
	printOpen: "Cetak",
	printHeading: "Cetak",
	printWhat: "Apa yang dicetak",
	printWhatClassList: "Daftar kelas",
	printWhatGroups: "Hasil kelompok",
	printWhatBoth: "Keduanya",
	printOnTheClassList: "Pada daftar kelas",
	printShowAbsent: "Tampilkan siswa yang tidak hadir",
	printShowLetters: "Tampilkan jenis kelamin dan huruf bersama/terpisah",
	printIncludeAvatars: "Sertakan avatar",
	printCancel: "Batal",
	printConfirm: "Cetak",
	printClassListHeading: "Daftar kelas",
	printGroupsHeading: "Kelompok",
	printedOn: "Dicetak {on}",
	printHereToday: "{here} siswa hadir hari ini · {absent} tidak hadir",
	boardOpen: "Layar penuh",
	boardExit: "Keluar dari layar penuh",
	boardShuffle: "Acak lagi",
	boardWaiting: "Menunggu dikelompokkan",
	boardAbsentNote: "Nomor {absent} tidak hadir.",
	staleRefuseExport: "Kelompok ini sudah tidak berlaku lagi. Acak lagi sebelum menyimpannya.",
	staleRefusePrint: "Kelompok ini sudah tidak berlaku lagi. Acak lagi sebelum mencetaknya.",
	errors: {
		NO_STUDENTS: "Tambahkan siswa, atau pastikan tidak semuanya ditandai tidak hadir.",
		TOO_MANY_STUDENTS: "Jumlah siswa itu melebihi batas alat ini. Paling banyak {max}.",
		DUPLICATE_NUMBER: "Nomor siswa {number} dipakai dua kali. Berikan setiap siswa nomor yang berbeda.",
		INVALID_GROUP_SIZE: "Setiap kelompok membutuhkan minimal 1 siswa.",
		INVALID_GROUP_COUNT: "Anda membutuhkan minimal 1 kelompok.",
		TOO_MANY_GROUPS: "Jumlah siswa tidak cukup untuk sebanyak itu kelompok. Paling banyak Anda bisa membuat {max}.",
		TOGETHER_APART_CLASH: "{names} ditandai untuk disatukan sekaligus dipisahkan satu sama lain. Hapus huruf yang menyatukan mereka, atau huruf yang memisahkan mereka.",
		TOGETHER_UNIT_TOO_LARGE: "Huruf \"{letter}\" digunakan oleh {unit} siswa, padahal kelompok terbesar di sini hanya menampung {groupSize} siswa. Perbesar kelompoknya, atau berikan huruf \"{letter}\" ke lebih sedikit siswa.",
		TOGETHER_NO_ARRANGEMENT: "Tidak ada cara membagi kelas Anda menjadi {groupsTried} kelompok sambil tetap menyatukan siswa yang harus disatukan. Perbesar kelompoknya, atau berikan setiap huruf ke lebih sedikit siswa.",
		TOGETHER_SEARCH_GAVE_UP: "Huruf yang harus disatukan di sini terlalu banyak untuk dihitung. Coba gunakan lebih sedikit huruf, atau perbesar kelompoknya.",
		KEEP_APART_IMPOSSIBLE: "{names} {howMany, select, two {keduanya} other {semuanya}} harus dipisahkan satu sama lain, sehingga Anda membutuhkan minimal {groupsNeeded} kelompok. Tambah jumlah kelompok atau hapus salah satu aturannya.",
		KEEP_APART_NO_ARRANGEMENT: "Tidak ada cara membagi kelas Anda menjadi {groupsTried} kelompok sambil tetap memisahkan siswa yang harus dipisahkan. Tambah jumlah kelompok atau hapus salah satu aturannya.",
		KEEP_APART_SEARCH_GAVE_UP: "Aturan pemisahan di sini terlalu banyak untuk dihitung. Coba hapus sebagian aturannya.",
		BOTH_RULES_NO_ARRANGEMENT: "Tidak ada cara membagi kelas Anda menjadi {groupsTried} kelompok sambil tetap menyatukan siswa yang harus disatukan dan memisahkan siswa yang harus dipisahkan. Pencarian ini tidak bisa memastikan aturan mana yang jadi masalah, jadi coba salah satu perbaikan ini: untuk huruf yang harus disatukan, perbesar kelompoknya atau berikan hurufnya ke lebih sedikit siswa; untuk aturan pemisahan, tambah jumlah kelompoknya atau hapus salah satu aturan itu.",
		BOTH_RULES_SEARCH_GAVE_UP: "Huruf yang harus disatukan dan aturan pemisahan di sini terlalu banyak untuk dihitung sekaligus. Coba gunakan lebih sedikit huruf dari kedua jenis itu, atau perbesar kelompoknya.",
		SEX_NEEDS_ALL_SET: "{names} belum memiliki jenis kelamin, jadi mode ini tidak bisa dijalankan sampai jenis kelamin semua siswa terisi. Isi jenis kelamin untuk mereka, atau matikan mode ini.",
		SEX_SEPARATE_SPLITS_UNIT: "{names} ditandai untuk disatukan, tetapi {howMany, select, two {tidak berjenis kelamin sama} other {tidak semuanya berjenis kelamin sama}}, sehingga tidak bisa membentuk kelompok satu jenis kelamin. Hapus huruf yang menyatukan mereka, atau matikan mode ini.",
		SEX_SEPARATE_IMPOSSIBLE: "Laki-laki dan perempuan tidak bisa tetap berada di kelompok terpisah dalam {groupsRequested} kelompok sekaligus memenuhi aturan Anda yang lain. Pencarian ini tidak bisa memastikan aturan mana yang jadi masalah, jadi coba salah satu perbaikan ini: minta jumlah kelompok yang berbeda, atau matikan mode ini.",
		SEX_SEPARATE_SEARCH_GAVE_UP: "Huruf yang harus disatukan dan aturan pemisahan di sini terlalu banyak untuk dihitung sekaligus, sambil juga menjaga laki-laki dan perempuan di kelompok terpisah. Coba gunakan lebih sedikit huruf, atau matikan mode ini."
	},
	warnings: {
		SEX_SPILLOVER: "{sex, select, M {{names} bergabung dengan kelompok perempuan karena jumlah laki-laki tidak cukup untuk membentuk kelompok sendiri. Ini murni soal angka, bukan kesalahan yang perlu diperbaiki.} other {{names} bergabung dengan kelompok laki-laki karena jumlah perempuan tidak cukup untuk membentuk kelompok sendiri. Ini murni soal angka, bukan kesalahan yang perlu diperbaiki.}}",
		SEX_BOTH_TOO_SMALL: "{names} digabungkan menjadi satu kelompok karena jumlah laki-laki maupun perempuan tidak cukup untuk membentuk kelompok sendiri-sendiri. Ini murni soal angka, bukan kesalahan yang perlu diperbaiki."
	}
};
// src/lib/i18n/zh.ts
/**
* zh — generated by `scripts/i18n-scaffold.mjs` from en.ts and the DeepL
* cache (#22), then REVIEWED BY HAND. Re-rendering discards those reviews, so
* the generator refuses to overwrite this file without `--force`.
*
* Every message is a template rebuilt from DeepL's translation of the
* sentences it can say, and checked to fill exactly the slots English fills
* (#136).
*
* MACHINE-TRANSLATED COPY IS A FIRST DRAFT. It has been checked for structure
* — placeholders intact, protected names preserved, nothing empty — and NOT
* for fluency, which needs a speaker of this language.
*/
var zh = {
	title: "课堂小组创建器",
	description: "立即将班级分成小组——直接在浏览器中完成，无需向任何地方发送数据。",
	heading: "课堂小组创建器",
	lead: "由Shyden专为教师打造。公平地给全班分组需要花费您本就不多的时间，而手动操作又容易引发关于“偏袒”的争议。只需一次点击，即可完成分组——完全免费，无需注册，且有关您班级的信息绝不会离开您的浏览器。",
	privacy: "所有操作都在您的浏览器中完成。班级名单绝不会离开此页面。",
	howToHeading: "使用方法",
	howToWhat: "只需输入班级人数以及每组希望安排多少名学生，系统就会自动将学生随机分组。除非整个班级的人数少于您设定的数量，否则每个小组的人数都不会少于该数量。",
	howToSteps: [
		"填写你班上的学生人数。",
		"选择如何给他们分组。",
		"点击“开始分组”。"
	],
	classLabel: "班级（可选）",
	studentsLabel: "学生人数",
	studentsHelp: "学生均为匿名，并按编号区分——学生1、学生2，依此类推。",
	studentsLockedReason: "由您的列表设定。如需修改，请在“学生详情”中添加或移除学生。",
	absentNumbersLabel: "学生编号",
	keepTogetherLabel: "同组",
	keepApartLabel: "分开",
	absentNumbersHelp: "缺席学生的学生编号，用逗号分隔。",
	pairNumbersHelp: "逗号连接一对；分号开始新的一对——3,9; 14,15。",
	numbersLockedReason: "由您的列表设定。如需修改，请在“学生详情”中标记缺席和配对。",
	numbersNotWholeMessage: "“{text}”不是整数。请输入 1 到 {count} 之间的学号。",
	numbersAboveCountMessage: "没有 {text} 号。您有 {count} 名学生。",
	numbersAboveMaximumMessage: "没有 {text} 号。本页面最多支持 {max} 名学生。",
	numbersDuplicateMessage: "{text} 号出现了两次。每个编号只能出现在一处。",
	numbersLonelySetMessage: "一对至少需要两个编号，而 {text} 只有一个。",
	numbersTooManySetsMessage: "配对数量超出本页面的上限。{text} 多出了一对。",
	numbersNoCountMessage: "请先填写学生人数。",
	groupedNote: "{typed} 人中有 {grouped} 人已分组——学号 {absent} 缺席。",
	modeLabel: "按……划分",
	modePerGroup: "每组学生人数",
	modeGroupCount: "组数",
	groupSizeLabel: "每个小组的学生",
	groupCountLabel: "有多少个小组",
	sexMixLabel: "将男生和女生平均分配",
	sexSeparateLabel: "让男生和女生分开",
	sexWhyNoList: "在“学生详情”中添加您的学生，并为每位学生设置“M”或“F”，以便使用这些功能。",
	sexWhyUnset: "在被分组的{grouped}名学生中，有{unset}名学生的性别未设置。请打开“学生详情”页面，为他们设置“M”或“F”，以便使用这些功能。",
	sexWhyReturning: "{who} 已不再标记为缺席，但未设置性别。这些选项需要为每个被分组的学生分别设置。",
	leftoversLabel: "如果还有剩余的学生",
	leftoversSpread: "把他们平均分到各组",
	leftoversBunch: "把他们全都放进同一个组",
	leftoversHelp: "无论哪种情况，除非整个班级的人数都少于你选择的数量，否则任何小组的人数都不会少于你选择的数量。",
	soundOn: "声音：开",
	soundOff: "声音：关",
	speedLabel: "速度",
	speedNormal: "正常",
	speedFast: "快",
	speedSkip: "跳过动画",
	sectionStudentsHeading: "学生详情",
	sectionGroupingHeading: "分组选项",
	sectionImportExportHeading: "导入 / 导出",
	sectionSoundHeading: "声音和动画",
	rosterColNumber: "#",
	rosterColName: "姓名",
	rosterColSex: "性别",
	rosterColAbsent: "缺席",
	rosterColTogether: "在一起",
	rosterColApart: "分开",
	rosterUnset: "—",
	rosterSexMale: "M",
	rosterSexFemale: "F",
	rosterAddStudent: "+ 添加学生",
	rosterAddSeveral: "+ 添加几个……",
	rosterHowMany: "要加多少？",
	rosterAddConfirm: "添加",
	rosterAbsentPill: "缺席",
	rosterAbsentConsequence: "在分组时，被标记为缺席的学生不会被纳入其中。",
	rosterCountLine: "{total} 名学生 · {here} 在场 · {absent} 缺席",
	rosterDuplicateMessage: "编号 {number} 已被 {name} 占用。每位学生都需要一个专属编号。",
	rosterNoSexMessage: "{names} 仍需标注 M 或 F。在分组之前，每位学生都必须标注一项。",
	rosterClashMessage: "{names} 被放在一起，因此无法再把他们分开。",
	rosterGapWarning: "你的班级名单似乎不完整。缺少 {missing} 号的学生。如果这些学生已经转学，那也没关系——请打开“学生详情”进行核对。",
	rosterOpenRefusedMessage: "“学生详情”最多可显示 {max} 名学生。若要单独列出该班级，请降低该数值。",
	rosterAtLimitMessage: "“学生详情”最多可容纳 {max} 名学生。若要添加另一名学生，请先移除一名学生。",
	rosterRoomMessage: "还有{room}个名额。",
	rosterRemove: "删除",
	rosterClearAll: "清除全部",
	stateNoneAdded: "未添加",
	stateNamed: "{n} 已命名",
	stateAbsent: "{n} 缺席",
	stateTogether: "{n} 一起",
	stateApart: "{n} 分开",
	stateAdded: "{n} 已添加",
	stateNone: "无",
	stateMixed: "男女平均分配",
	stateSeparated: "按性别划分",
	stateBunched: "剩余学生归入同一组",
	stateNothingToSave: "目前尚无内容可保存",
	stateUnsaved: "未保存的更改 — 导出以保留这些更改",
	makeGroups: "开始分组",
	again: "重新洗牌",
	needsJs: "此工具需要启用 JavaScript。",
	resultsHeading: "您的分组",
	resultsHeadingNamed: "{className} — 您的分组",
	resultsSummary: "{groups} 个小组，由 {students} 名学生组成。",
	groupLabel: "第 {n} 组",
	studentNumber: "学生 {n}",
	staleMode: "这些分组已经过时了——每组人数发生了变化。",
	staleLeftovers: "这些分组已经过时了——“剩余学生”选项已经更改了。",
	staleSexMode: "这些分组已经过时了——男女生的分组方式已经发生了变化。",
	staleRoster: "这些组已经过时了——班级名单已经变更。",
	csvProblemEmptyFile: "该文件为空。",
	csvProblemUnreadable: "无法读取该文件。请重新选择该文件。",
	csvProblemNoNumberColumn: "该文件中没有编号列。每个学生都需要一个编号。",
	csvProblemNumberBlank: "行 {row} — 编号处为空。每位学生都需要一个。",
	csvProblemNumberNotWhole: "行 {row} — 编号 '{value}' 不是整数。",
	csvProblemNumberTooLow: "行 {row} — 编号 '{value}' 太小。编号从 1 开始。",
	csvProblemDuplicateNumber: "行 {row} — 编号 {value} 已被行 {firstRow} 占用。",
	csvProblemSex: "行 {row} — 性别 '{value}' 无法识别。请使用 {accepted}，或留空。",
	csvProblemAbsent: "行 {row} — 缺席 '{value}' 无法识别。请使用 {accepted}，或留空。",
	csvProblemLetter: "第{row}行 — {column} '{value}' 不是单个字母。",
	csvProblemTooMany: "该文件中包含 {found} 名学生。“学生详情”最多可容纳 {max} 名学生。",
	csvWrongLanguage: "这看起来像是一份 {language} 班级名单。请打开该页面的 {version} 版本以导入它。",
	csvLanguageName: {
		en: "英语",
		id: "印尼语",
		zh: "中文",
		vi: "越南语",
		th: "泰语"
	},
	csvLanguageVersion: {
		en: "英语",
		id: "印尼语",
		zh: "中文",
		vi: "越南语",
		th: "泰语"
	},
	ioExportClassList: "导出班级名单",
	ioExportGroups: "导出分组",
	ioDownloadTemplate: "下载模板",
	ioImportLabel: "导入班级名单",
	ioProblemsHeading: "未导入此文件：",
	ioReplaceWarning: "这将取代您当前的班级名单——{total}名学生，其中{named}名已命名。",
	ioReplaceConfirm: "替换它",
	ioReplaceCancel: "保留当前名单",
	ioImported: "已导入 {total} 名学生。",
	ioBothLanguages: "还以另一种语言导出",
	ioBothLanguagesHint: "您的文件现已以该语言保存。系统会以您选择的语言打开第二个标签页，其中显示相同的班级名单，供您核对并保存。系统不会存储任何内容，也不会将任何信息发送至任何地方。",
	ioHandoverBlocked: "无法打开第二个标签页。您的班级名单仍在此页面——请允许弹出窗口，然后重试。",
	ioHandoverTimedOut: "第二个标签页没有请求班级名单。您的班级名单仍在此页面——请关闭那个标签页，然后重试。",
	ioHandoverNotOffered: "没有收到班级名单。请返回另一个标签页，然后重试。",
	ioHandoverSent: "您的班级名单现已以{language}打开。",
	printOpen: "打印",
	printHeading: "打印",
	printWhat: "打印内容",
	printWhatClassList: "班级名单",
	printWhatGroups: "分组结果",
	printWhatBoth: "两者",
	printOnTheClassList: "在班级名单上",
	printShowAbsent: "显示缺席的学生",
	printShowLetters: "显示性别以及“在一起/分开”的字母",
	printIncludeAvatars: "包含头像",
	printCancel: "取消",
	printConfirm: "打印",
	printClassListHeading: "班级名单",
	printGroupsHeading: "组",
	printedOn: "打印于 {on}",
	printHereToday: "{here} 今天到校的学生 · {absent} 缺席的学生",
	boardOpen: "全屏",
	boardExit: "退出全屏模式",
	boardShuffle: "重新洗牌",
	boardWaiting: "等待分组",
	boardAbsentNote: "学号 {absent} 缺席。",
	staleRefuseExport: "这些分组已经过时了。保存前请重新洗牌。",
	staleRefusePrint: "这些分组已经过时了。打印前请重新洗牌。",
	errors: {
		NO_STUDENTS: "添加一些学生，或者确保其中至少有一人未被标记为缺席。",
		TOO_MANY_STUDENTS: "该工具最多只能处理 {max} 名学生。",
		DUPLICATE_NUMBER: "学生编号 {number} 被重复使用了两次。请给每位学生分配一个唯一的编号。",
		INVALID_GROUP_SIZE: "每个小组至少需要1名学生。",
		INVALID_GROUP_COUNT: "您至少需要创建1个小组。",
		TOO_MANY_GROUPS: "学生人数不足以分成这么多组。最多只能分成 {max} 组。",
		TOGETHER_APART_CLASH: "{names} 既被标记为“在一起”，又被标记为“分开”。请从其中一个中移除“在一起”或“分开”的字母。",
		TOGETHER_UNIT_TOO_LARGE: "有 {unit} 名学生带有字母“{letter}”，但这里最大的小组只能容纳 {groupSize} 人。请扩大小组规模，或者把字母“{letter}”分配给更少的学生。",
		TOGETHER_NO_ARRANGEMENT: "无论如何都无法将你的班级分成 {groupsTried} 个小组，同时又让所有需要待在一起的学生保持在一起。要么扩大每个小组的规模，要么将每个字母分配给更少的学生。",
		TOGETHER_SEARCH_GAVE_UP: "这里的“在一起”字母太多，难以逐一处理。请尝试减少字母数量，或者扩大小组。",
		KEEP_APART_IMPOSSIBLE: "{howMany, select, two {{names} 都需要彼此分开，因此你至少需要 {groupsNeeded} 个组。要么增加组数，要么删除其中一条规则。} other {{names} 都需要彼此分开，因此你至少需要 {groupsNeeded} 个组。要么增加组数，要么删除其中一条规则。}}",
		KEEP_APART_NO_ARRANGEMENT: "无法将你的班级分成 {groupsTried} 个小组，同时把所有需要分开的学生都分到不同组。要么增加小组数量，要么取消其中一条规则。",
		KEEP_APART_SEARCH_GAVE_UP: "这里的“分开”规则太多，难以逐一处理。试着删除其中一些吧。",
		BOTH_RULES_NO_ARRANGEMENT: "无法将你的班级分成 {groupsTried} 个小组，同时满足所有“在一起”字母和所有“分开”字母。系统无法判断是哪一类规则造成了问题，因此请尝试以下任一方法：扩大小组，或者把某个“在一起”字母分配给更少的学生；或者增加小组数量，或者取消其中一条“分开”规则。",
		BOTH_RULES_SEARCH_GAVE_UP: "这里的“在一起”和“分开”字母太多，无法一次全部处理。请尝试减少任一类字母的数量，或者扩大小组。",
		SEX_NEEDS_ALL_SET: "{names} 未设置性别，因此在此模式下，必须先为每位学生设置性别，该模式才能运行。请为每位学生设置性别，或关闭此功能。",
		SEX_SEPARATE_SPLITS_UNIT: "{howMany, select, two {{names} 已被标记为“在一起”，但并非同一性别，因此无法组成单一性别的小组。请从其中一人身上移除“在一起”字母，或关闭此模式。} other {{names} 已被标记为“在一起”，但并非全是同一性别，因此无法组成单一性别的小组。请从其中一人身上移除“在一起”字母，或关闭此模式。}}",
		SEX_SEPARATE_IMPOSSIBLE: "在 {groupsRequested} 个小组中，无法同时满足将男生和女生分在不同小组以及您设定的其他规则的要求。搜索功能无法确定是哪条规则导致了问题，因此请尝试以下任一解决方法：指定不同数量的小组，或者关闭此模式。",
		SEX_SEPARATE_SEARCH_GAVE_UP: "这里的“在一起”和“分开”字母太多，无法在把男孩和女孩分到不同组的同时完成分组。请尝试减少字母数量，或者关闭此模式。"
	},
	warnings: {
		SEX_SPILLOVER: "{sex, select, M {{names}加入了一个女生组，因为男生人数不足，无法单独组成一个组。这纯粹是人数分配的结果，并非需要纠正的错误。} other {{names} 加入了一个男孩小组，因为女孩人数不足，无法单独组成一个小组。这只是人数分配的结果，并非需要纠正的错误。}}",
		SEX_BOTH_TOO_SMALL: "{names} 被归入一个合并组，是因为无论哪一性别的人数都不够多，无法单独组成一个组。这只是人数分布的自然结果，并非需要更正的错误。"
	}
};
// src/lib/i18n/vi.ts
/**
* vi — generated by `scripts/i18n-scaffold.mjs` from en.ts and the DeepL
* cache (#22), then REVIEWED BY HAND. Re-rendering discards those reviews, so
* the generator refuses to overwrite this file without `--force`.
*
* Every message is a template rebuilt from DeepL's translation of the
* sentences it can say, and checked to fill exactly the slots English fills
* (#136).
*
* MACHINE-TRANSLATED COPY IS A FIRST DRAFT. It has been checked for structure
* — placeholders intact, protected names preserved, nothing empty — and NOT
* for fluency, which needs a speaker of this language.
*/
var vi = {
	title: "Trình tạo nhóm trong lớp học",
	description: "Chia lớp học của bạn thành các nhóm ngay lập tức — ngay trên trình duyệt, mà không cần gửi dữ liệu đi đâu cả.",
	heading: "Trình tạo nhóm trong lớp học",
	lead: "Được phát triển dành cho giáo viên, bởi Shyden. Việc chia lớp một cách công bằng tốn thời gian mà bạn không có, và nếu làm thủ công thì dễ dẫn đến tranh cãi về việc thiên vị. Công cụ này giúp bạn hoàn thành việc đó chỉ với một cú nhấp chuột — miễn phí, không cần đăng ký, và mọi thông tin về lớp học của bạn sẽ không bao giờ rời khỏi trình duyệt.",
	privacy: "Mọi thứ đều diễn ra ngay trong trình duyệt của bạn. Danh sách lớp học sẽ không bao giờ được chuyển ra khỏi trang này.",
	howToHeading: "Cách sử dụng",
	howToWhat: "Hãy cho chương trình biết lớp của bạn có bao nhiêu học sinh và bạn muốn mỗi nhóm có bao nhiêu học sinh. Chương trình sẽ xáo trộn danh sách và phân chia học sinh vào các nhóm, đồng thời đảm bảo không có nhóm nào có số lượng học sinh ít hơn số lượng bạn yêu cầu, trừ khi cả lớp có ít học sinh hơn số đó.",
	howToSteps: [
		"Hãy cho biết trong lớp bạn có bao nhiêu học sinh.",
		"Hãy chọn cách chia nhóm cho các em.",
		"Nhấn vào “Tạo nhóm”."
	],
	classLabel: "Lớp (tùy chọn)",
	studentsLabel: "Số lượng học sinh",
	studentsHelp: "Các học sinh được giấu tên và đánh số — Học sinh 1, Học sinh 2, v.v.",
	studentsLockedReason: "Được thiết lập theo danh sách của bạn. Để thay đổi danh sách này, hãy thêm hoặc xóa học sinh trong phần “Thông tin học sinh”.",
	absentNumbersLabel: "Mã học sinh",
	keepTogetherLabel: "Xếp cùng nhóm",
	keepApartLabel: "Xếp khác nhóm",
	absentNumbersHelp: "Mã học sinh của những học sinh vắng mặt, phân tách bằng dấu phẩy.",
	pairNumbersHelp: "Dấu phẩy nối một cặp; dấu chấm phẩy bắt đầu cặp mới — 3,9; 14,15.",
	numbersLockedReason: "Được thiết lập theo danh sách của bạn. Hãy đánh dấu vắng mặt và ghép cặp trong phần “Thông tin học sinh” để thay đổi.",
	numbersNotWholeMessage: "“{text}” không phải là số nguyên. Hãy nhập số thứ tự từ 1 đến {count}.",
	numbersAboveCountMessage: "Không có số {text}. Bạn có {count} học sinh.",
	numbersAboveMaximumMessage: "Không có số {text}. Trang này chỉ hỗ trợ tối đa {max} học sinh.",
	numbersDuplicateMessage: "Số {text} được liệt kê hai lần. Mỗi số chỉ thuộc về một chỗ.",
	numbersLonelySetMessage: "Một cặp cần ít nhất hai số, nhưng {text} chỉ có một mình.",
	numbersTooManySetsMessage: "Số cặp vượt quá khả năng của trang này. {text} là cặp dư ra.",
	numbersNoCountMessage: "Hãy điền số lượng học sinh trước.",
	groupedNote: "{grouped} trong số {typed} học sinh đã được chia nhóm — số {absent} vắng mặt.",
	modeLabel: "Phân chia theo",
	modePerGroup: "Số học sinh trong mỗi nhóm",
	modeGroupCount: "Số lượng nhóm",
	groupSizeLabel: "Học sinh trong mỗi nhóm",
	groupCountLabel: "Có bao nhiêu nhóm",
	sexMixLabel: "Phân chia nam và nữ một cách cân bằng",
	sexSeparateLabel: "Giữ các bé trai và bé gái riêng biệt",
	sexWhyNoList: "Hãy thêm học sinh của bạn vào phần “Thông tin học sinh” và chọn M hoặc F cho từng em để sử dụng các tính năng này.",
	sexWhyUnset: "{unset} trong số {grouped} học sinh đang được phân nhóm chưa được chỉ định giới tính. Hãy mở “Thông tin học sinh” và chọn M hoặc F cho các em để có thể sử dụng các tùy chọn này.",
	sexWhyReturning: "{who} đã quay lại nhưng chưa được gán giới tính. Các tùy chọn này yêu cầu phải có thông tin về giới tính cho từng học sinh trong nhóm.",
	leftoversLabel: "Nếu vẫn còn học sinh",
	leftoversSpread: "Chia đều các em vào các nhóm",
	leftoversBunch: "Gộp tất cả vào một nhóm",
	leftoversHelp: "Dù thế nào đi nữa, không có nhóm nào có quy mô nhỏ hơn quy mô mà bạn đã chọn, trừ khi cả lớp có ít học sinh hơn số đó.",
	soundOn: "Bật âm thanh",
	soundOff: "Tắt âm thanh",
	speedLabel: "Tốc độ",
	speedNormal: "Bình thường",
	speedFast: "Nhanh",
	speedSkip: "Bỏ qua hoạt ảnh",
	sectionStudentsHeading: "Thông tin học sinh",
	sectionGroupingHeading: "Các tùy chọn phân nhóm",
	sectionImportExportHeading: "Nhập / xuất",
	sectionSoundHeading: "Âm thanh và hoạt ảnh",
	rosterColNumber: "#",
	rosterColName: "Tên",
	rosterColSex: "Giới tính",
	rosterColAbsent: "Vắng mặt",
	rosterColTogether: "Cùng nhau",
	rosterColApart: "Tách biệt",
	rosterUnset: "—",
	rosterSexMale: "M",
	rosterSexFemale: "F",
	rosterAddStudent: "+ Thêm học sinh",
	rosterAddSeveral: "+ Thêm một vài…",
	rosterHowMany: "Thêm bao nhiêu?",
	rosterAddConfirm: "Thêm",
	rosterAbsentPill: "vắng mặt",
	rosterAbsentConsequence: "Học sinh được ghi là vắng mặt sẽ không được tính vào khi chia nhóm.",
	rosterCountLine: "{total} học sinh · {here} có mặt · {absent} vắng mặt",
	rosterDuplicateMessage: "Số {number} đã được {name} sử dụng. Mỗi học sinh cần có một số riêng.",
	rosterNoSexMessage: "{names} vẫn cần ghi M hoặc F. Mỗi học sinh đều phải có một trong hai ký hiệu này thì mới có thể chia nhóm được.",
	rosterClashMessage: "{names} được xếp cùng nhau, nên không thể đồng thời tách biệt các em.",
	rosterGapWarning: "Danh sách lớp của bạn có vẻ chưa đầy đủ. Thiếu các học sinh mang số {missing}. Nếu những em học sinh đó đã chuyển trường thì không sao cả — hãy mở phần “Thông tin học sinh” để kiểm tra.",
	rosterOpenRefusedMessage: "Thông tin học sinh có thể chứa tối đa {max} học sinh. Hãy giảm con số này để hiển thị lớp học này dưới dạng danh sách riêng lẻ.",
	rosterAtLimitMessage: "Thông tin học sinh có thể chứa tối đa {max} học sinh. Hãy xóa một học sinh để thêm học sinh khác.",
	rosterRoomMessage: "Vẫn còn chỗ cho {room} học sinh nữa.",
	rosterRemove: "Xóa",
	rosterClearAll: "Xóa tất cả",
	stateNoneAdded: "chưa có mục nào được thêm vào",
	stateNamed: "{n} đã có tên",
	stateAbsent: "{n} vắng mặt",
	stateTogether: "{n} cùng nhau",
	stateApart: "{n} tách biệt",
	stateAdded: "{n} đã được thêm vào",
	stateNone: "không có",
	stateMixed: "nam và nữ cân bằng",
	stateSeparated: "phân chia theo giới tính",
	stateBunched: "học sinh còn lại gộp vào một nhóm",
	stateNothingToSave: "chưa có gì để lưu cả",
	stateUnsaved: "các thay đổi chưa được lưu — hãy xuất để giữ lại chúng",
	makeGroups: "Tạo nhóm",
	again: "Trộn lại",
	needsJs: "Công cụ này yêu cầu bật JavaScript.",
	resultsHeading: "Các nhóm của bạn",
	resultsHeadingNamed: "{className} — các nhóm của bạn",
	resultsSummary: "{groups} nhóm từ {students} học sinh.",
	groupLabel: "Nhóm {n}",
	studentNumber: "Học sinh {n}",
	staleMode: "Các nhóm này đã lỗi thời — quy mô nhóm đã thay đổi.",
	staleLeftovers: "Các nhóm này đã lỗi thời — lựa chọn “học sinh còn lại” đã thay đổi.",
	staleSexMode: "Các nhóm này đã lỗi thời — cách phân nhóm các em trai và em gái đã thay đổi.",
	staleRoster: "Các nhóm này đã lỗi thời — danh sách lớp đã thay đổi.",
	csvProblemEmptyFile: "Tệp này trống.",
	csvProblemUnreadable: "Không thể đọc được tệp đó. Hãy thử chọn lại tệp đó.",
	csvProblemNoNumberColumn: "Tệp này không có cột số. Mỗi học sinh cần có số thứ tự.",
	csvProblemNumberBlank: "Dòng {row} — chưa có số thứ tự. Mỗi học sinh cần có một số.",
	csvProblemNumberNotWhole: "Dòng {row} — số '{value}' không phải là số nguyên.",
	csvProblemNumberTooLow: "Dòng {row} — số '{value}' quá nhỏ. Các số bắt đầu từ 1.",
	csvProblemDuplicateNumber: "Dòng {row} — số {value} đã được dòng {firstRow} sử dụng.",
	csvProblemSex: "Dòng {row} — giới tính '{value}' không được nhận diện. Hãy sử dụng {accepted} hoặc để trống.",
	csvProblemAbsent: "Dòng {row} — vắng mặt '{value}' không được nhận diện. Hãy sử dụng {accepted} hoặc để trống.",
	csvProblemLetter: "Dòng {row} — {column} '{value}' không phải là một ký tự duy nhất.",
	csvProblemTooMany: "Tệp này có {found} học sinh. “Thông tin học sinh” chứa được tối đa {max} học sinh.",
	csvWrongLanguage: "Đây có vẻ là một danh sách lớp bằng {language}. Hãy mở phiên bản {version} của trang này để nhập nó.",
	csvLanguageName: {
		en: "Tiếng Anh",
		id: "Tiếng Indonesia",
		zh: "Tiếng Trung",
		vi: "Tiếng Việt",
		th: "Tiếng Thái"
	},
	csvLanguageVersion: {
		en: "Tiếng Anh",
		id: "Tiếng Indonesia",
		zh: "Tiếng Trung",
		vi: "Tiếng Việt",
		th: "Tiếng Thái"
	},
	ioExportClassList: "Xuất danh sách lớp",
	ioExportGroups: "Xuất nhóm",
	ioDownloadTemplate: "Tải xuống mẫu",
	ioImportLabel: "Nhập danh sách lớp học",
	ioProblemsHeading: "Tệp này chưa được nhập:",
	ioReplaceWarning: "Danh sách này sẽ thay thế danh sách lớp hiện tại của bạn — {total} học sinh, {named} em đã có tên.",
	ioReplaceConfirm: "Thay thế nó",
	ioReplaceCancel: "Giữ nguyên danh sách hiện tại",
	ioImported: "Đã nhập {total} học sinh.",
	ioBothLanguages: "Cũng xuất sang ngôn ngữ khác",
	ioBothLanguagesHint: "Tệp của bạn hiện đã được lưu lại bằng ngôn ngữ này. Một tab thứ hai sẽ mở ra bằng ngôn ngữ bạn đã chọn, với danh sách lớp học giống hệt, để bạn kiểm tra và lưu lại tại đó. Không có dữ liệu nào được lưu trữ và cũng không có dữ liệu nào được gửi đi đâu cả.",
	ioHandoverBlocked: "Không thể mở tab thứ hai. Danh sách lớp học của bạn vẫn còn ở đây — hãy cho phép cửa sổ bật lên và thử lại.",
	ioHandoverTimedOut: "Tab thứ hai chưa bao giờ yêu cầu danh sách lớp. Danh sách lớp của bạn vẫn còn ở đây — hãy đóng tab đó lại và thử lại.",
	ioHandoverNotOffered: "Chưa nhận được danh sách lớp. Hãy quay lại tab khác và thử lại.",
	ioHandoverSent: "Danh sách lớp học của bạn hiện đã được mở tại {language}.",
	printOpen: "In",
	printHeading: "In",
	printWhat: "Nội dung cần in",
	printWhatClassList: "Danh sách lớp",
	printWhatGroups: "Kết quả chia nhóm",
	printWhatBoth: "Cả hai",
	printOnTheClassList: "Trong danh sách lớp",
	printShowAbsent: "Hiển thị danh sách học sinh vắng mặt",
	printShowLetters: "Hiển thị giới tính và các chữ cái \"cùng nhau\"/\"tách biệt\"",
	printIncludeAvatars: "Thêm ảnh đại diện",
	printCancel: "Hủy",
	printConfirm: "In",
	printClassListHeading: "Danh sách lớp",
	printGroupsHeading: "Các nhóm",
	printedOn: "In ngày {on}",
	printHereToday: "{here} học sinh có mặt hôm nay · {absent} vắng mặt",
	boardOpen: "Toàn màn hình",
	boardExit: "Thoát chế độ toàn màn hình",
	boardShuffle: "Trộn lại",
	boardWaiting: "Đang chờ được phân nhóm",
	boardAbsentNote: "Số {absent} vắng mặt.",
	staleRefuseExport: "Các nhóm này đã lỗi thời. Hãy trộn lại trước khi lưu chúng.",
	staleRefusePrint: "Các nhóm này đã lỗi thời. Hãy trộn lại trước khi in chúng.",
	errors: {
		NO_STUDENTS: "Thêm một số học sinh vào, hoặc đảm bảo rằng ít nhất một trong số các em đó không bị ghi là vắng mặt.",
		TOO_MANY_STUDENTS: "Số học sinh đó vượt quá số lượng mà công cụ này có thể xử lý. Số lượng tối đa là {max}.",
		DUPLICATE_NUMBER: "Số học sinh {number} đã được sử dụng hai lần. Hãy cấp cho mỗi học sinh một số riêng.",
		INVALID_GROUP_SIZE: "Mỗi nhóm cần có ít nhất 1 học sinh.",
		INVALID_GROUP_COUNT: "Bạn cần có ít nhất 1 nhóm.",
		TOO_MANY_GROUPS: "Số lượng học sinh không đủ để chia thành nhiều nhóm như vậy. Số lượng nhóm tối đa mà bạn có thể lập là {max}.",
		TOGETHER_APART_CLASH: "{names} được đánh dấu để vừa ở cùng nhau, vừa phải tách biệt khỏi nhau. Hãy loại bỏ chữ cái biểu thị “ở cùng nhau” hoặc chữ cái biểu thị “tách biệt” khỏi một trong số các em.",
		TOGETHER_UNIT_TOO_LARGE: "Chữ cái \"{letter}\" có {unit} học sinh, nhưng nhóm lớn nhất ở đây chỉ chứa được {groupSize} học sinh. Hãy tăng quy mô các nhóm lên, hoặc phân chữ cái \"{letter}\" cho ít học sinh hơn.",
		TOGETHER_NO_ARRANGEMENT: "Không có cách nào để chia lớp của bạn thành {groupsTried} nhóm mà vẫn giữ được những học sinh cần ở cùng nhau lại với nhau. Hãy tăng quy mô các nhóm lên, hoặc chia mỗi chữ cái cho ít học sinh hơn.",
		TOGETHER_SEARCH_GAVE_UP: "Ở đây có quá nhiều chữ cái “cùng nhau” nên không thể xử lý hết. Hãy thử dùng ít chữ cái hơn, hoặc tăng quy mô các nhóm.",
		KEEP_APART_IMPOSSIBLE: "{howMany, select, two {{names} đều cần được tách biệt với nhau, do đó bạn sẽ cần ít nhất {groupsNeeded} nhóm. Hãy tạo thêm nhóm hoặc loại bỏ một trong các quy tắc.} other {{names} đều phải được tách biệt với nhau, do đó bạn sẽ cần ít nhất {groupsNeeded} nhóm. Hãy tạo thêm nhóm hoặc loại bỏ một trong các quy tắc.}}",
		KEEP_APART_NO_ARRANGEMENT: "Không có cách nào để chia lớp của bạn thành {groupsTried} nhóm mà vẫn tách biệt tất cả những học sinh cần được tách biệt. Hãy tạo thêm nhóm hoặc loại bỏ một trong các quy tắc.",
		KEEP_APART_SEARCH_GAVE_UP: "Ở đây có quá nhiều quy tắc xếp khác nhóm, khó mà xử lý hết được. Hãy thử loại bỏ một số quy tắc trong số đó.",
		BOTH_RULES_NO_ARRANGEMENT: "Không có cách nào để chia lớp của bạn thành {groupsTried} nhóm mà vẫn đáp ứng đồng thời mọi chữ cái “cùng nhau” và mọi chữ cái “tách biệt”. Quá trình tìm kiếm không thể xác định được loại quy tắc nào gây ra vấn đề, vì vậy hãy thử một trong hai cách: tăng quy mô các nhóm hoặc gán một chữ cái “cùng nhau” cho ít học sinh hơn; hoặc tạo thêm nhóm hoặc bỏ một trong các quy tắc “tách biệt”.",
		BOTH_RULES_SEARCH_GAVE_UP: "Ở đây có quá nhiều chữ cái “cùng nhau” và “tách biệt” để có thể xử lý hết cùng một lúc. Hãy thử dùng ít chữ cái hơn ở cả hai loại, hoặc tăng quy mô các nhóm.",
		SEX_NEEDS_ALL_SET: "{names} chưa được chỉ định giới tính, do đó chế độ này sẽ không thể hoạt động cho đến khi tất cả học sinh đều được chỉ định. Hãy chỉ định giới tính cho từng em hoặc tắt tính năng này đi.",
		SEX_SEPARATE_SPLITS_UNIT: "{howMany, select, two {{names} được đánh dấu để ở cùng nhau, nhưng không cùng giới tính, nên họ không thể tạo thành một nhóm cùng giới. Hãy gỡ bỏ chữ “cùng nhau” khỏi một trong số họ, hoặc tắt chế độ này đi.} other {{names} được đánh dấu để ở cùng nhau, nhưng không phải tất cả đều cùng giới tính, nên họ không thể tạo thành một nhóm cùng giới. Hãy gỡ bỏ chữ “cùng nhau” khỏi một trong số họ, hoặc tắt chế độ này đi.}}",
		SEX_SEPARATE_IMPOSSIBLE: "Không thể chia các em trai và em gái thành các nhóm riêng biệt trong {groupsRequested} nhóm mà vẫn đảm bảo tuân thủ các quy tắc khác của bạn. Hệ thống tìm kiếm không thể xác định được quy tắc nào là nguyên nhân gây ra vấn đề, vì vậy hãy thử một trong hai cách khắc phục sau: yêu cầu số lượng nhóm khác hoặc tắt chế độ này.",
		SEX_SEPARATE_SEARCH_GAVE_UP: "Ở đây có quá nhiều chữ cái “cùng nhau” và “tách biệt” để xử lý hết trong khi vẫn phải xếp nam và nữ vào các nhóm riêng. Hãy thử dùng ít chữ cái hơn hoặc tắt chế độ này đi."
	},
	warnings: {
		SEX_SPILLOVER: "{sex, select, M {{names} đã gia nhập một nhóm các bạn nữ vì không có đủ số lượng các bạn nam để thành lập một nhóm riêng. Đó chỉ đơn giản là cách phân chia số lượng, chứ không phải là một sai lầm cần khắc phục.} other {{names} đã gia nhập một nhóm các bạn nam vì không có đủ số lượng các bạn nữ để thành lập một nhóm riêng. Đó chỉ đơn giản là cách phân chia số lượng, chứ không phải là một sai lầm cần khắc phục.}}",
		SEX_BOTH_TOO_SMALL: "{names} đã được xếp vào một nhóm chung vì số lượng của cả hai giới đều không đủ để thành lập một nhóm riêng. Đó chỉ đơn giản là cách phân chia theo số lượng, chứ không phải là một sai sót cần sửa chữa."
	}
};
// src/lib/i18n/th.ts
/**
* th — generated by `scripts/i18n-scaffold.mjs` from en.ts and the DeepL
* cache (#22), then REVIEWED BY HAND. Re-rendering discards those reviews, so
* the generator refuses to overwrite this file without `--force`.
*
* Every message is a template rebuilt from DeepL's translation of the
* sentences it can say, and checked to fill exactly the slots English fills
* (#136).
*
* MACHINE-TRANSLATED COPY IS A FIRST DRAFT. It has been checked for structure
* — placeholders intact, protected names preserved, nothing empty — and NOT
* for fluency, which needs a speaker of this language.
*/
var th = {
	title: "เครื่องมือสร้างกลุ่มในห้องเรียน",
	description: "แบ่งชั้นเรียนเป็นกลุ่มได้ทันที — ในเบราว์เซอร์ของคุณ โดยไม่ต้องส่งข้อมูลไปที่ใดทั้งสิ้น",
	heading: "เครื่องมือสร้างกลุ่มในห้องเรียน",
	lead: "ออกแบบมาสำหรับครู โดยShyden การแบ่งชั้นเรียนให้ยุติธรรมนั้นใช้เวลามาก ซึ่งคุณอาจไม่มีเวลาพอ และการทำด้วยมืออาจก่อให้เกิดข้อโต้แย้งว่าครูมีนักเรียนคนโปรด การแบ่งชั้นเรียนนี้ทำได้เพียงคลิกเดียว — ฟรี ไม่ต้องสมัคร และข้อมูลเกี่ยวกับชั้นเรียนของคุณจะไม่ถูกส่งออกจากเบราว์เซอร์เลย",
	privacy: "ทุกอย่างเกิดขึ้นในเบราว์เซอร์ของคุณเท่านั้น รายชื่อชั้นเรียนจะไม่ถูกส่งออกจากหน้านี้เลย",
	howToHeading: "วิธีใช้",
	howToWhat: "บอกระบบว่าชั้นเรียนของคุณมีนักเรียนกี่คน และต้องการให้นักเรียนในกลุ่มละกี่คน ระบบจะสับเปลี่ยนและจัดนักเรียนให้แต่ละกลุ่ม โดยไม่มีกลุ่มใดที่มีจำนวนนักเรียนน้อยกว่าที่คุณกำหนด เว้นแต่ทั้งชั้นเรียนจะมีจำนวนนักเรียนน้อยกว่านั้น",
	howToSteps: [
		"บอกจำนวนนักเรียนในชั้นของคุณว่ามีกี่คน",
		"เลือกวิธีแบ่งกลุ่มนักเรียน",
		"กด \"สร้างกลุ่ม\""
	],
	classLabel: "ชั้นเรียน (ไม่บังคับ)",
	studentsLabel: "จำนวนนักเรียน",
	studentsHelp: "นักเรียนจะไม่เปิดเผยชื่อและถูกกำหนดด้วยหมายเลข — นักเรียน 1, นักเรียน 2, และต่อไปเรื่อยๆ",
	studentsLockedReason: "กำหนดตามรายชื่อของคุณ เพิ่มหรือลบนักเรียนในส่วน \"รายละเอียดนักเรียน\" เพื่อปรับเปลี่ยน",
	absentNumbersLabel: "เลขประจำตัวนักเรียน",
	keepTogetherLabel: "ให้อยู่กลุ่มเดียวกัน",
	keepApartLabel: "ให้อยู่คนละกลุ่ม",
	absentNumbersHelp: "เลขประจำตัวนักเรียนของผู้ที่ขาดเรียน คั่นด้วยเครื่องหมายจุลภาค",
	pairNumbersHelp: "จุลภาคเชื่อมหนึ่งคู่ อัฒภาคเริ่มคู่ใหม่ — 3,9; 14,15",
	numbersLockedReason: "กำหนดตามรายชื่อของคุณ ทำเครื่องหมายการขาดเรียนและการจับคู่ในส่วน \"รายละเอียดนักเรียน\" เพื่อปรับเปลี่ยน",
	numbersNotWholeMessage: "\"{text}\" ไม่ใช่จำนวนเต็ม กรุณาพิมพ์หมายเลขประจำตัวตั้งแต่ 1 ถึง {count}",
	numbersAboveCountMessage: "ไม่มีหมายเลข {text} คุณมีนักเรียน {count} คน",
	numbersAboveMaximumMessage: "ไม่มีหมายเลข {text} หน้านี้รองรับนักเรียนได้สูงสุด {max} คน",
	numbersDuplicateMessage: "หมายเลข {text} ถูกระบุไว้สองครั้ง แต่ละหมายเลขต้องอยู่ในที่เดียวเท่านั้น",
	numbersLonelySetMessage: "หนึ่งคู่ต้องมีอย่างน้อยสองหมายเลข แต่ {text} มีเพียงหมายเลขเดียว",
	numbersTooManySetsMessage: "มีจำนวนคู่มากเกินกว่าที่หน้านี้จะรองรับได้ {text} เกินมาหนึ่งคู่",
	numbersNoCountMessage: "กรุณากรอกจำนวนนักเรียนก่อน",
	groupedNote: "จัดกลุ่มแล้ว {grouped} จาก {typed} คน — หมายเลข {absent} ขาดเรียน",
	modeLabel: "แบ่งตาม",
	modePerGroup: "จำนวนนักเรียนต่อกลุ่ม",
	modeGroupCount: "จำนวนกลุ่ม",
	groupSizeLabel: "นักเรียนในแต่ละกลุ่ม",
	groupCountLabel: "มีกี่กลุ่ม",
	sexMixLabel: "แบ่งเด็กชายและเด็กหญิงให้เท่ากัน",
	sexSeparateLabel: "ให้เด็กชายและเด็กหญิงอยู่แยกกัน",
	sexWhyNoList: "เพิ่มชื่อนักเรียนของคุณในส่วน \"รายละเอียดนักเรียน\" และกำหนดเพศ (M หรือ F) สำหรับแต่ละคนเพื่อใช้ฟังก์ชันนี้",
	sexWhyUnset: "นักเรียน {unset} จาก {grouped} คนที่ถูกจัดกลุ่มยังไม่ได้กำหนดเพศ เปิดส่วน \"รายละเอียดนักเรียน\" และกำหนด M หรือ F ให้พวกเขาเพื่อใช้ตัวเลือกเหล่านี้",
	sexWhyReturning: "{who} ได้กลับมาแล้ว แต่ยังไม่ได้กำหนดเพศ ตัวเลือกเหล่านี้จำเป็นต้องมีค่าสำหรับนักเรียนทุกคนที่ถูกจัดกลุ่ม",
	leftoversLabel: "หากมีนักเรียนเหลือ",
	leftoversSpread: "แบ่งให้เท่ากัน",
	leftoversBunch: "รวมทั้งหมดไว้ในกลุ่มเดียว",
	leftoversHelp: "ไม่ว่าจะอย่างไร กลุ่มใดก็ไม่มีขนาดเล็กกว่าขนาดที่คุณเลือก เว้นแต่ทั้งชั้นเรียนจะมีขนาดเล็กกว่า",
	soundOn: "เปิดเสียง",
	soundOff: "ปิดเสียง",
	speedLabel: "ความเร็ว",
	speedNormal: "ปกติ",
	speedFast: "เร็ว",
	speedSkip: "ข้ามส่วนแอนิเมชัน",
	sectionStudentsHeading: "รายละเอียดนักเรียน",
	sectionGroupingHeading: "ตัวเลือกการจัดกลุ่ม",
	sectionImportExportHeading: "นำเข้า / ส่งออก",
	sectionSoundHeading: "เสียงและภาพเคลื่อนไหว",
	rosterColNumber: "#",
	rosterColName: "ชื่อ",
	rosterColSex: "เพศ",
	rosterColAbsent: "ไม่มา",
	rosterColTogether: "ด้วยกัน",
	rosterColApart: "แยก",
	rosterUnset: "—",
	rosterSexMale: "M",
	rosterSexFemale: "F",
	rosterAddStudent: "+ เพิ่มนักเรียน",
	rosterAddSeveral: "+ เพิ่มหลายคน…",
	rosterHowMany: "เพิ่มกี่คน?",
	rosterAddConfirm: "เพิ่ม",
	rosterAbsentPill: "ไม่มา",
	rosterAbsentConsequence: "นักเรียนที่ถูกบันทึกว่าขาดเรียนจะไม่ถูกนับรวมในการจัดกลุ่ม",
	rosterCountLine: "{total} นักเรียน · {here} ที่นี่ · {absent} ขาด",
	rosterDuplicateMessage: "หมายเลข {number} ถูกใช้โดย {name} แล้ว นักเรียนทุกคนต้องมีหมายเลขของตัวเอง",
	rosterNoSexMessage: "{names} ยังต้องระบุเพศ (ชายหรือหญิง) ทุกนักเรียนต้องมีข้อมูลนี้ก่อนที่คุณจะสามารถจัดกลุ่มได้",
	rosterClashMessage: "{names} ถูกจัดให้อยู่ด้วยกัน จึงไม่สามารถแยกกันได้",
	rosterGapWarning: "รายชื่อนักเรียนของคุณดูเหมือนไม่ครบถ้วน มีหมายเลข {missing} ที่ขาดไป หากนักเรียนเหล่านั้นได้ลาออกแล้ว ก็ไม่เป็นปัญหา — เปิดหน้ารายละเอียดนักเรียนเพื่อตรวจสอบ",
	rosterOpenRefusedMessage: "รายละเอียดนักเรียนสามารถเก็บข้อมูลได้สูงสุด {max} คน หากต้องการแสดงรายชื่อนักเรียนในชั้นเรียนนี้แบบรายบุคคล ให้ลดจำนวนลง",
	rosterAtLimitMessage: "รายละเอียดนักเรียนสามารถเก็บได้สูงสุด {max} คน หากต้องการเพิ่มนักเรียนใหม่ ให้ลบนักเรียนเดิมออกก่อน",
	rosterRoomMessage: "ยังมีที่ว่างสำหรับ {room} นักเรียนเพิ่มเติม",
	rosterRemove: "ลบ",
	rosterClearAll: "ลบทั้งหมด",
	stateNoneAdded: "ยังไม่มีข้อมูล",
	stateNamed: "{n} ชื่อ",
	stateAbsent: "{n} ไม่มา",
	stateTogether: "{n} ด้วยกัน",
	stateApart: "{n} แยกกัน",
	stateAdded: "{n} ได้เพิ่มแล้ว",
	stateNone: "ไม่มี",
	stateMixed: "คละชายหญิงเท่ากัน",
	stateSeparated: "แบ่งตามเพศ",
	stateBunched: "นักเรียนที่เหลืออยู่ในกลุ่มเดียว",
	stateNothingToSave: "ยังไม่มีอะไรที่จะบันทึก",
	stateUnsaved: "การเปลี่ยนแปลงที่ยังไม่บันทึก — ส่งออกเพื่อเก็บรักษาการเปลี่ยนแปลงเหล่านั้น",
	makeGroups: "สร้างกลุ่ม",
	again: "สุ่มใหม่",
	needsJs: "เครื่องมือนี้ต้องเปิดใช้งาน JavaScript",
	resultsHeading: "กลุ่มของคุณ",
	resultsHeadingNamed: "{className} — กลุ่มของคุณ",
	resultsSummary: "{groups} กลุ่ม จาก {students} นักเรียน",
	groupLabel: "กลุ่ม {n}",
	studentNumber: "นักเรียน {n}",
	staleMode: "กลุ่มเหล่านี้ไม่ทันสมัยแล้ว — ขนาดของกลุ่มได้เปลี่ยนแปลงไปแล้ว",
	staleLeftovers: "กลุ่มเหล่านี้ล้าสมัยแล้ว — ตัวเลือก \"นักเรียนที่เหลือ\" ได้เปลี่ยนไปแล้ว",
	staleSexMode: "กลุ่มเหล่านี้ล้าสมัยแล้ว — วิธีแบ่งกลุ่มเด็กชายและเด็กหญิงได้เปลี่ยนแปลงไปแล้ว",
	staleRoster: "กลุ่มเหล่านี้ล้าสมัยแล้ว — รายชื่อชั้นเรียนได้เปลี่ยนแปลงแล้ว",
	csvProblemEmptyFile: "ไฟล์นี้ว่างเปล่า",
	csvProblemUnreadable: "ไม่สามารถอ่านไฟล์นั้นได้ โปรดลองเลือกไฟล์นั้นอีกครั้ง",
	csvProblemNoNumberColumn: "ไฟล์นี้ไม่มีคอลัมน์หมายเลข นักเรียนทุกคนต้องมีหมายเลข",
	csvProblemNumberBlank: "แถว {row} — ไม่ได้ใส่หมายเลข นักเรียนทุกคนต้องมีหมายเลข",
	csvProblemNumberNotWhole: "แถว {row} — หมายเลข '{value}' ไม่ใช่จำนวนเต็ม",
	csvProblemNumberTooLow: "แถว {row} — หมายเลข '{value}' ต่ำเกินไป หมายเลขเริ่มต้นที่ 1",
	csvProblemDuplicateNumber: "แถว {row} — หมายเลข {value} ถูกใช้แล้วโดยแถว {firstRow}",
	csvProblemSex: "แถว {row} — ไม่เข้าใจค่า '{value}' สำหรับเพศ ใช้ {accepted} หรือทิ้งว่างไว้",
	csvProblemAbsent: "แถว {row} — ไม่เข้าใจค่า '{value}' สำหรับการขาดเรียน ใช้ {accepted} หรือทิ้งว่างไว้",
	csvProblemLetter: "แถว {row} — {column} '{value}' ไม่ใช่ตัวอักษรเดียว",
	csvProblemTooMany: "ไฟล์นี้มี {found} นักเรียน รายละเอียดนักเรียนสามารถเก็บได้สูงสุด {max} ราย",
	csvWrongLanguage: "นี่ดูเหมือนเป็นรายชื่อชั้นเรียน {language} เปิดหน้านี้ในเวอร์ชัน {version} เพื่อนำเข้า",
	csvLanguageName: {
		en: "ภาษาอังกฤษ",
		id: "ภาษาอินโดนีเซีย",
		zh: "ภาษาจีน",
		vi: "ภาษาเวียดนาม",
		th: "ไทย"
	},
	csvLanguageVersion: {
		en: "ภาษาอังกฤษ",
		id: "ภาษาอินโดนีเซีย",
		zh: "ภาษาจีน",
		vi: "ภาษาเวียดนาม",
		th: "ไทย"
	},
	ioExportClassList: "ส่งออกรายชื่อชั้นเรียน",
	ioExportGroups: "ส่งออกกลุ่ม",
	ioDownloadTemplate: "ดาวน์โหลดแม่แบบ",
	ioImportLabel: "นำเข้ารายชื่อชั้นเรียน",
	ioProblemsHeading: "ไฟล์นี้ยังไม่ถูกนำเข้า:",
	ioReplaceWarning: "ข้อมูลนี้จะแทนที่รายชื่อนักเรียนปัจจุบันของคุณ — นักเรียน {total} คน มีชื่อแล้ว {named} คน",
	ioReplaceConfirm: "แทนที่",
	ioReplaceCancel: "เก็บรายชื่อปัจจุบันไว้",
	ioImported: "นำเข้านักเรียน {total} คนแล้ว",
	ioBothLanguages: "ส่งออกเป็นภาษาอื่นด้วย",
	ioBothLanguagesHint: "ไฟล์ของคุณถูกบันทึกแล้ว ในภาษานี้ แท็บที่สองจะเปิดขึ้นในภาษาที่คุณเลือก พร้อมด้วยรายชื่อชั้นเรียนเดียวกัน เพื่อให้คุณตรวจสอบและบันทึกที่นั่น ไม่มีข้อมูลใดถูกเก็บไว้ และไม่มีข้อมูลใดถูกส่งไปที่ใดทั้งสิ้น",
	ioHandoverBlocked: "ไม่สามารถเปิดแท็บที่สองได้ รายชื่อชั้นเรียนของคุณยังอยู่ที่นี่ — โปรดอนุญาตหน้าต่างป๊อปอัพแล้วลองอีกครั้ง",
	ioHandoverTimedOut: "แท็บที่สองไม่เคยขอรายชื่อชั้นเรียนเลย รายชื่อชั้นเรียนของคุณยังอยู่ที่นี่ — ปิดแท็บนั้นแล้วลองอีกครั้ง",
	ioHandoverNotOffered: "ยังไม่ได้รับรายชื่อนักเรียน โปรดกลับไปยังแท็บอื่นและลองอีกครั้ง",
	ioHandoverSent: "รายชื่อนักเรียนของคุณได้เปิดแล้วใน {language}",
	printOpen: "พิมพ์",
	printHeading: "พิมพ์",
	printWhat: "พิมพ์อะไร",
	printWhatClassList: "รายชื่อนักเรียน",
	printWhatGroups: "ผลการจัดกลุ่ม",
	printWhatBoth: "ทั้งสอง",
	printOnTheClassList: "ในรายชื่อนักเรียน",
	printShowAbsent: "แสดงรายชื่อนักเรียนที่ขาดเรียน",
	printShowLetters: "แสดงเพศ และตัวอักษร \"ด้วยกัน\"/\"แยก\"",
	printIncludeAvatars: "เพิ่มรูปโปรไฟล์",
	printCancel: "ยกเลิก",
	printConfirm: "พิมพ์",
	printClassListHeading: "รายชื่อนักเรียน",
	printGroupsHeading: "กลุ่ม",
	printedOn: "พิมพ์เมื่อ {on}",
	printHereToday: "{here} นักเรียนที่มาร่วมเรียนวันนี้ · {absent} ไม่มา",
	boardOpen: "เต็มหน้าจอ",
	boardExit: "ปิดโหมดเต็มหน้าจอ",
	boardShuffle: "สุ่มใหม่",
	boardWaiting: "กำลังรอการจัดกลุ่ม",
	boardAbsentNote: "หมายเลข {absent} ขาดเรียน",
	staleRefuseExport: "กลุ่มเหล่านี้ล้าสมัยแล้ว โปรดสุ่มใหม่ก่อนที่จะบันทึก",
	staleRefusePrint: "กลุ่มเหล่านี้ล้าสมัยแล้ว โปรดสุ่มใหม่ก่อนพิมพ์",
	errors: {
		NO_STUDENTS: "เพิ่มนักเรียนบ้าง หรือตรวจสอบให้แน่ใจว่าอย่างน้อยมีนักเรียนหนึ่งคนที่ไม่ถูกบันทึกว่าขาดเรียน",
		TOO_MANY_STUDENTS: "จำนวนนักเรียนนั้นมากกว่าที่เครื่องมือนี้สามารถรับได้ จำนวนสูงสุดคือ {max}",
		DUPLICATE_NUMBER: "หมายเลขนักเรียน {number} ถูกใช้ซ้ำสองครั้ง โปรดกำหนดหมายเลขเฉพาะให้กับนักเรียนแต่ละคน",
		INVALID_GROUP_SIZE: "แต่ละกลุ่มต้องมีนักเรียนอย่างน้อย 1 คน",
		INVALID_GROUP_COUNT: "คุณต้องมีอย่างน้อย 1 กลุ่ม",
		TOO_MANY_GROUPS: "จำนวนนักเรียนไม่เพียงพอสำหรับกลุ่มจำนวนมากขนาดนั้น จำนวนกลุ่มสูงสุดที่สามารถจัดได้คือ {max}",
		TOGETHER_APART_CLASH: "{names} ถูกทำเครื่องหมายให้อยู่ด้วยกันและให้แยกกันในเวลาเดียวกัน ให้ลบตัวอักษร \"อยู่ด้วยกัน\" หรือ \"แยกกัน\" ออกจากหนึ่งในนั้น",
		TOGETHER_UNIT_TOO_LARGE: "ตัวอักษร \"{letter}\" มีนักเรียน {unit} คน แต่กลุ่มใหญ่ที่สุดที่นี่รับได้เพียง {groupSize} คนเท่านั้น ให้เพิ่มขนาดกลุ่มให้ใหญ่ขึ้น หรือจัดให้นักเรียนตัวอักษร \"{letter}\" น้อยลง",
		TOGETHER_NO_ARRANGEMENT: "ไม่มีวิธีใดที่จะจัดชั้นเรียนของคุณให้เข้าอยู่ใน {groupsTried} กลุ่มได้ โดยยังคงให้ทุกคนที่จำเป็นต้องอยู่ด้วยกันอยู่ด้วยกันได้ ให้ขยายขนาดกลุ่มให้ใหญ่ขึ้น หรือให้ตัวอักษรแต่ละตัวกับนักเรียนจำนวนน้อยลง",
		TOGETHER_SEARCH_GAVE_UP: "ที่นี่มีตัวอักษร \"ด้วยกัน\" มากเกินไปจนไม่สามารถจัดการได้ทั้งหมด ลองใช้ตัวอักษรให้น้อยลง หรือเพิ่มขนาดกลุ่มให้ใหญ่ขึ้น",
		KEEP_APART_IMPOSSIBLE: "{howMany, select, two {{names} ทั้งสองต้องถูกแยกออกจากกัน ดังนั้นคุณจึงจำเป็นต้องมีกลุ่มอย่างน้อย {groupsNeeded} กลุ่ม คุณสามารถสร้างกลุ่มเพิ่มเติม หรือลบกฎหนึ่งข้อออกไป} other {{names} ทั้งหมดต้องถูกแยกออกจากกัน ดังนั้นคุณจึงจำเป็นต้องมีกลุ่มอย่างน้อย {groupsNeeded} กลุ่ม คุณสามารถสร้างกลุ่มเพิ่มเติม หรือลบกฎหนึ่งข้อออกไป}}",
		KEEP_APART_NO_ARRANGEMENT: "ไม่มีทางที่จะจัดชั้นเรียนของคุณให้เข้าอยู่ใน {groupsTried} กลุ่มได้ โดยยังคงแยกทุกคนที่ต้องแยกกันให้อยู่คนละกลุ่ม ดังนั้น คุณต้องเพิ่มจำนวนกลุ่มให้มากขึ้น หรือยกเลิกกฎข้อใดข้อหนึ่ง",
		KEEP_APART_SEARCH_GAVE_UP: "มีกฎ “ให้อยู่คนละกลุ่ม” มากเกินไปจนยากที่จะปฏิบัติตาม ลองลบออกบางส่วนดู",
		BOTH_RULES_NO_ARRANGEMENT: "ไม่มีวิธีใดที่จะจัดนักเรียนในชั้นของคุณให้เข้าอยู่ใน {groupsTried} กลุ่มได้ โดยยังคงทำตามตัวอักษร \"ด้วยกัน\" และตัวอักษร \"แยก\" ทั้งหมดในเวลาเดียวกัน การค้นหาไม่สามารถระบุได้ว่ากฎประเภทใดเป็นปัญหา ดังนั้นลองใช้วิธีแก้ไขอย่างใดอย่างหนึ่งต่อไปนี้: ขยายขนาดกลุ่มให้ใหญ่ขึ้น หรือให้ตัวอักษร \"ด้วยกัน\" กับนักเรียนจำนวนน้อยลง หรือสร้างกลุ่มเพิ่มเติม หรือยกเลิกกฎ \"แยก\" หนึ่งข้อ",
		BOTH_RULES_SEARCH_GAVE_UP: "ที่นี่มีตัวอักษร \"ด้วยกัน\" และ \"แยก\" มากเกินไปจนไม่สามารถจัดการได้ทั้งหมดในครั้งเดียว ลองใช้ตัวอักษรประเภทใดประเภทหนึ่งให้น้อยลง หรือเพิ่มขนาดกลุ่มให้ใหญ่ขึ้น",
		SEX_NEEDS_ALL_SET: "{names} ยังไม่มีการกำหนดเพศ ดังนั้นโหมดนี้จึงไม่สามารถทำงานได้จนกว่านักเรียนทุกคนจะได้รับการกำหนดเพศแล้ว โปรดกำหนดเพศให้กับแต่ละคน หรือปิดโหมดนี้ลง",
		SEX_SEPARATE_SPLITS_UNIT: "{howMany, select, two {{names} ถูกทำเครื่องหมายให้อยู่ด้วยกัน แต่ไม่ใช่เพศเดียวกัน จึงไม่สามารถจัดเป็นกลุ่มที่มีเพศเดียวได้ โปรดลบตัวอักษร \"ด้วยกัน\" ออกจากนักเรียนคนใดคนหนึ่ง หรือปิดโหมดนี้} other {{names} ถูกทำเครื่องหมายให้อยู่ด้วยกัน แต่ไม่ใช่ทั้งหมดเป็นเพศเดียวกัน จึงไม่สามารถจัดเป็นกลุ่มที่มีเพศเดียวได้ โปรดลบตัวอักษร \"ด้วยกัน\" ออกจากนักเรียนคนใดคนหนึ่ง หรือปิดโหมดนี้}}",
		SEX_SEPARATE_IMPOSSIBLE: "ไม่สามารถแบ่งเด็กชายและเด็กหญิงเป็นกลุ่มแยกกันใน {groupsRequested} กลุ่มได้ พร้อมทั้งปฏิบัติตามกฎอื่นๆ ของคุณด้วย ระบบค้นหาไม่สามารถระบุได้ว่ากฎใดเป็นปัญหา ดังนั้นลองใช้วิธีแก้ไขใดวิธีหนึ่งต่อไปนี้: กำหนดจำนวนกลุ่มที่ต่างออกไป หรือปิดโหมดนี้",
		SEX_SEPARATE_SEARCH_GAVE_UP: "ที่นี่มีตัวอักษร \"ด้วยกัน\" และ \"แยก\" มากเกินไปจนไม่สามารถจัดการได้ พร้อมกับต้องแบ่งเด็กชายและเด็กหญิงเป็นกลุ่มต่างกัน ลองใช้ตัวอักษรน้อยลง หรือปิดโหมดนี้ไป"
	},
	warnings: {
		SEX_SPILLOVER: "{sex, select, M {{names} ได้เข้าร่วมกลุ่มเด็กหญิง เนื่องจากไม่มีเด็กชายเพียงพอที่จะจัดกลุ่มของตัวเองได้ นั่นเป็นเพียงการแบ่งกลุ่มตามจำนวนเท่านั้น ไม่ใช่ข้อผิดพลาดที่ต้องแก้ไข} other {{names} ได้เข้าร่วมกลุ่มเด็กชาย เนื่องจากไม่มีเด็กหญิงเพียงพอที่จะจัดกลุ่มของตัวเองได้ นั่นเป็นเพียงการแบ่งกลุ่มตามจำนวนเท่านั้น ไม่ใช่ข้อผิดพลาดที่ต้องแก้ไข}}",
		SEX_BOTH_TOO_SMALL: "{names} ถูกรวมไว้ในกลุ่มเดียว เนื่องจากจำนวนของทั้งสองเพศไม่เพียงพอที่จะจัดเป็นกลุ่มแยกกัน นั่นเป็นเพียงการแบ่งตามจำนวนเท่านั้น ไม่ใช่ข้อผิดพลาดที่ต้องแก้ไข"
	}
};
// src/lib/i18n/site.ts
/**
* Site-wide copy — header, footer, homepage, 404 and the Glory Points page.
*
* Kept beside its translation on purpose: the pair drifts far less when both
* languages are in one file and a reviewer can see them together. Tool-specific
* strings live in en.ts / id.ts.
*
* `SiteStrings` is derived from the English object, so the Indonesian one is
* checked at build time — a missing key is a compile error, never a silently
* English sentence on an Indonesian page.
*/
var siteEn = {
	nav: {
		shytalk: "ShyTalk",
		yaweloIdle: "Yawelo Idle",
		tools: "Tools",
		contact: "Contact"
	},
	menuLabel: "Toggle navigation menu",
	themeDarkMode: "Dark mode",
	skipToContent: "Skip to content",
	home: {
		title: "Shyden — small software, made with care",
		description: "Small software, made with care. Coming soon: ShyTalk, live rooms for learning a language by speaking it, and Yawelo Idle, an idle game for learning one.",
		heroHeading: "Shyden makes small software, with care.",
		heroLead: "Coming soon: two new ways to learn a language. Talk it out in ShyTalk's live rooms, or play your way through Yawelo Idle, an idle game where every word you learn carries you further.",
		exploreShytalk: "Explore ShyTalk",
		exploreYaweloIdle: "Explore Yawelo Idle",
		opensAt: "opens",
		comingSoon: "Coming soon",
		shytalkKicker: "Learn by talking",
		shytalkBody: "Take a seat in a live room and talk — with people learning your language, or in a free lesson with a real teacher when you want the structure.",
		shytalkFeature1: "Live audio rooms with up to eight seats",
		shytalkFeature2: "Ask for a seat, or just listen until you're ready",
		shytalkFeature3: "Free lessons with real teachers",
		shytalkFeature4: "Moderated, age-segregated, and built to stay friendly",
		shytalkShotAlt: "The ShyTalk app on a phone, showing a live audio room with people on its seats and the room chat below them.",
		visitShytalk: "Visit the ShyTalk site",
		yaweloIdleKicker: "Learn by playing",
		yaweloIdleBody: "An idle game for learning a real language. Journey across the Indonesian archipelago, or across the English-speaking world, and the words you pick up power the game.",
		yaweloIdleFeature1: "Learn Indonesian from English, or English from Indonesian",
		yaweloIdleFeature2: "Review a word and it grows stronger",
		yaweloIdleFeature3: "No ads, no energy timers, no paid progress",
		yaweloIdleFeature4: "Miss a day and lose nothing. Nobody is forced to study.",
		visitYaweloIdle: "Visit the Yawelo Idle site",
		yaweloIdleVideoName: "A 10-second preview of Yawelo Idle",
		yaweloIdleVideoShows: "What the video shows",
		yaweloIdleVideoDescription: "A 10-second preview with music and no speech. 'Learn by playing' and 'Coming soon' introduce Yawelo Idle over a glowing teal circuit pattern. A split scene follows: London, with Big Ben and a red bus, on one side, and a tropical coast with a volcano and palm trees on the other, under 'Choose your side: Indonesian or English'. Three Indonesian phrases then appear beside their English: selamat pagi, good morning; terima kasih, thank you; selamat datang, welcome. Four promises follow: no ads, no energy timers, no paid progress, and miss a day, lose nothing. It ends on 'Yawelo Idle, coming soon', the address yaweloidle.com, and 'by Shyden, shyden.co.uk'.",
		toolsHeading: "While you're waiting, try these.",
		toolsLead: "Two tools, ready to use. Free, no sign-up, and working right now.",
		toolBadge: "Live now",
		workCalculatorsTitle: "YeeTalk Calculators",
		workCalculatorsBody: "Work out the coins, beans and gift value behind a YeeTalk glory points target, or what a gift gives once it's received.",
		openCalculators: "Open the calculators",
		workClassroomTitle: "Classroom Group Creator",
		workClassroomBody: "Type or import a class list and get fair, random groups in seconds. Built for teachers, free forever.",
		openClassroom: "Open the group creator",
		getInTouch: "Get in touch",
		pauseMotion: "Pause motion"
	},
	notFound: {
		title: "Page not found — Shyden",
		description: "The page you were looking for doesn't exist.",
		heading: "Page not found",
		body: "That page doesn't exist.",
		backHome: "Back to the homepage"
	},
	support: {
		title: "Support — Shyden",
		description: "Send Shyden Labs a question, a problem or an idea about any product.",
		heading: "Support",
		intro: "Questions, problems or ideas about any Shyden Labs product? Send a message here and the reply comes by email."
	},
	legal: {
		privacy: "Privacy",
		englishOnly: "This page is available in English only."
	},
	calculators: {
		title: "YeeTalk Calculators — Shyden",
		description: "Work out YeeTalk glory points, coins, beans and gift value — instantly, in your browser.",
		forYeetalk: "For YeeTalk ↗",
		heading: "YeeTalk Calculators",
		lead: "Two companion tools for YeeTalk's in-app gifting, built by Shyden. Work out what it takes to reach a glory points target, or what a gift is worth once it's received.",
		needsJs: "This calculator needs JavaScript enabled.",
		errors: {
			empty: "Please enter a number.",
			notWhole: "Please enter a whole number.",
			zero: "Enter a number greater than zero.",
			tooLarge: "That number is too large."
		},
		glory: {
			heading: "Glory Points Calculator",
			howToHeading: "How to use it",
			howToSteps: [
				"Enter the number of glory points you want to reach in the box below.",
				"Select Calculate — or press Enter.",
				"Read off the exact coins, beans and total gift value you need to hit that target."
			],
			inputLabel: "Glory points",
			calculate: "Calculate",
			resultLine: (coins, beans, gift) => `${coins} coins → ${beans} beans → ${gift} total gift value`,
			assumptions: "Assumes 1 coin per point, 0.9 coins per bean, and gifts converting to beans at 40%."
		},
		gift: {
			heading: "Gift Value Calculator",
			howToHeading: "How to use it",
			howToSteps: [
				"Enter the value of the gift in the box below.",
				"Select Calculate — or press Enter.",
				"Read off the beans the gift gives and the coins those beans redeem for."
			],
			inputLabel: "Gift value",
			calculate: "Calculate",
			resultLine: (gift, beans, coins) => `${gift} gift value → ${beans} beans → ${coins} coins`,
			assumptions: "Assumes gifts convert to beans at 40% and each bean redeems for 0.9 coins, rounded down to whole beans and coins."
		}
	},
	language: {
		label: "Language",
		betaLabel: "beta translation",
		betaNotice: "Translations may not be accurate. If you notice a mistake, please report it."
	},
	report: {
		open: "Report a translation problem",
		intro: "Reports go to Shyden and are deleted once they have been dealt with.",
		quoteLabel: "Which words are wrong?",
		quoteHint: "Start typing and choose the words from the list, or copy them from the page.",
		suggestionLabel: "What should it say? (optional)",
		noteLabel: "Anything else? (optional)",
		personalDetailsHint: "Please don't include names or contact details.",
		honeypotLabel: "Leave this field empty",
		send: "Send report",
		sent: "Thank you. Your report has been sent.",
		notFound: "Those words aren't on this page. Choose them from the list, or copy a shorter piece without any names or numbers.",
		rejected: "That report couldn't be sent. Please check the form and try again.",
		failed: "Something went wrong and your report wasn't sent. Please try again later.",
		formFull: "Thank you for your help. The form has received as many reports as it can take for now, so this one was not sent. Please try again later.",
		connectionFull: "Thank you for your help. To keep this form reliable, each internet connection can send a limited number of reports, and yours has reached that limit. Reports from other people on a shared connection count towards it too. Please try again later."
	}
};
var siteId = {
	nav: {
		shytalk: "ShyTalk",
		yaweloIdle: "Yawelo Idle",
		tools: "Alat",
		contact: "Kontak"
	},
	menuLabel: "Buka atau tutup menu navigasi",
	themeDarkMode: "Mode gelap",
	skipToContent: "Lewati ke konten",
	home: {
		title: "Shyden — perangkat lunak kecil, dibuat dengan cermat",
		description: "Perangkat lunak kecil, dibuat dengan cermat. Segera hadir: ShyTalk, ruang langsung untuk belajar bahasa dengan berbicara, dan Yawelo Idle, gim idle untuk belajar bahasa.",
		heroHeading: "Shyden membuat perangkat lunak kecil, dengan cermat.",
		heroLead: "Segera hadir: dua cara baru untuk belajar bahasa. Berbicaralah langsung di ruang ShyTalk, atau bermainlah bersama Yawelo Idle, gim idle yang membawa Anda makin jauh dengan setiap kata yang Anda pelajari.",
		exploreShytalk: "Jelajahi ShyTalk",
		exploreYaweloIdle: "Jelajahi Yawelo Idle",
		opensAt: "membuka",
		comingSoon: "Segera hadir",
		shytalkKicker: "Belajar dengan berbicara",
		shytalkBody: "Ambil kursi di ruang langsung dan mulailah berbicara — dengan orang yang sedang belajar bahasa Anda, atau dalam pelajaran gratis bersama guru sungguhan bila Anda menginginkan yang lebih terstruktur.",
		shytalkFeature1: "Ruang audio langsung dengan hingga delapan kursi",
		shytalkFeature2: "Minta kursi, atau cukup mendengarkan sampai Anda siap",
		shytalkFeature3: "Pelajaran gratis bersama guru sungguhan",
		shytalkFeature4: "Dimoderasi, dipisahkan menurut usia, dan dibuat agar tetap ramah",
		shytalkShotAlt: "Aplikasi ShyTalk di ponsel, menampilkan ruang audio langsung dengan orang-orang di kursinya dan obrolan ruangan di bawahnya.",
		visitShytalk: "Kunjungi situs ShyTalk",
		yaweloIdleKicker: "Belajar dengan bermain",
		yaweloIdleBody: "Gim idle untuk mempelajari bahasa sungguhan. Jelajahi kepulauan Indonesia, atau dunia berbahasa Inggris, dan kata-kata yang Anda pelajari menggerakkan permainan.",
		yaweloIdleFeature1: "Belajar bahasa Indonesia dari bahasa Inggris, atau bahasa Inggris dari bahasa Indonesia",
		yaweloIdleFeature2: "Ulangi sebuah kata dan kata itu makin kuat",
		yaweloIdleFeature3: "Tanpa iklan, tanpa batas energi, tanpa kemajuan berbayar",
		yaweloIdleFeature4: "Lewatkan sehari dan Anda tidak kehilangan apa pun. Tidak ada yang dipaksa belajar.",
		visitYaweloIdle: "Kunjungi situs Yawelo Idle",
		yaweloIdleVideoName: "Cuplikan 10 detik Yawelo Idle",
		yaweloIdleVideoShows: "Isi video",
		yaweloIdleVideoDescription: "Cuplikan 10 detik dengan musik, tanpa narasi. 'Belajar dengan bermain' dan 'Segera hadir' memperkenalkan Yawelo Idle dengan latar pola sirkuit hijau toska yang bercahaya. Lalu layar terbagi dua: di satu sisi London, dengan Big Ben dan bus merah, di sisi lain pantai tropis dengan gunung berapi dan pohon palem, di bawah tulisan 'Pilih bahasa Anda: bahasa Indonesia atau bahasa Inggris'. Kemudian tiga ungkapan bahasa Indonesia muncul di samping padanan bahasa Inggrisnya: selamat pagi, good morning; terima kasih, thank you; selamat datang, welcome. Setelah itu muncul empat janji: tanpa iklan, tanpa batas energi, tanpa kemajuan berbayar, dan lewatkan sehari tanpa kehilangan apa pun. Cuplikan ditutup dengan 'Yawelo Idle, segera hadir', alamat yaweloidle.com, dan 'oleh Shyden, shyden.co.uk'.",
		toolsHeading: "Sambil menunggu, coba ini.",
		toolsLead: "Dua alat, siap dipakai. Gratis, tanpa pendaftaran, dan berfungsi sekarang juga.",
		toolBadge: "Aktif sekarang",
		workCalculatorsTitle: "Kalkulator YeeTalk",
		workCalculatorsBody: "Hitung koin, bean, dan nilai hadiah di balik target glory points YeeTalk, atau apa yang diberikan sebuah hadiah setelah diterima.",
		openCalculators: "Buka kalkulator",
		workClassroomTitle: "Pembuat Kelompok Kelas",
		workClassroomBody: "Ketik atau impor daftar kelas dan dapatkan kelompok acak yang adil dalam hitungan detik. Dibuat untuk guru, gratis selamanya.",
		openClassroom: "Buka pembuat kelompok",
		getInTouch: "Hubungi",
		pauseMotion: "Jeda gerakan"
	},
	notFound: {
		title: "Halaman tidak ditemukan — Shyden",
		description: "Halaman yang Anda cari tidak ada.",
		heading: "Halaman tidak ditemukan",
		body: "Halaman itu tidak ada.",
		backHome: "Kembali ke beranda"
	},
	support: {
		title: "Dukungan — Shyden",
		description: "Kirim pertanyaan, masalah, atau ide tentang produk apa pun kepada Shyden Labs.",
		heading: "Dukungan",
		intro: "Ada pertanyaan, masalah, atau ide tentang produk Shyden Labs? Kirim pesan di sini dan balasannya dikirim lewat email."
	},
	legal: {
		privacy: "Privasi",
		englishOnly: "Halaman ini hanya tersedia dalam bahasa Inggris."
	},
	calculators: {
		title: "Kalkulator YeeTalk — Shyden",
		description: "Hitung glory points, koin, bean, dan nilai hadiah YeeTalk — seketika, di peramban Anda.",
		forYeetalk: "Untuk YeeTalk ↗",
		heading: "Kalkulator YeeTalk",
		lead: "Dua alat pendamping untuk fitur hadiah di dalam aplikasi YeeTalk, buatan Shyden. Hitung apa yang diperlukan untuk mencapai target glory points, atau berapa nilai sebuah hadiah setelah diterima.",
		needsJs: "Kalkulator ini memerlukan JavaScript yang aktif.",
		errors: {
			empty: "Silakan masukkan angka.",
			notWhole: "Silakan masukkan bilangan bulat.",
			zero: "Masukkan angka lebih besar dari nol.",
			tooLarge: "Angka itu terlalu besar."
		},
		glory: {
			heading: "Kalkulator Glory Points",
			howToHeading: "Cara menggunakannya",
			howToSteps: [
				"Masukkan jumlah glory points yang ingin Anda capai pada kotak di bawah.",
				"Pilih Hitung — atau tekan Enter.",
				"Baca jumlah persis koin, bean, dan total nilai hadiah yang diperlukan untuk mencapai target itu."
			],
			inputLabel: "Glory points",
			calculate: "Hitung",
			resultLine: (coins, beans, gift) => `${coins} koin → ${beans} bean → ${gift} total nilai hadiah`,
			assumptions: "Mengasumsikan 1 koin per poin, 0,9 koin per bean, dan hadiah dikonversi ke bean sebesar 40%."
		},
		gift: {
			heading: "Kalkulator Nilai Hadiah",
			howToHeading: "Cara menggunakannya",
			howToSteps: [
				"Masukkan nilai hadiah pada kotak di bawah ini.",
				"Pilih Hitung — atau tekan Enter.",
				"Baca bean yang diberikan hadiah dan koin yang bisa ditukarkan dengan bean tersebut."
			],
			inputLabel: "Nilai hadiah",
			calculate: "Hitung",
			resultLine: (gift, beans, coins) => `${gift} nilai hadiah → ${beans} bean → ${coins} koin`,
			assumptions: "Asumsinya, hadiah dikonversi menjadi bean dengan rasio 40%, dan setiap bean dapat ditukarkan dengan 0,9 koin, dengan jumlah bean dan koin dibulatkan ke bawah ke angka bulat."
		}
	},
	language: {
		label: "Bahasa",
		betaLabel: "terjemahan beta",
		betaNotice: "Terjemahan mungkin tidak akurat. Jika Anda menemukan kesalahan, silakan laporkan."
	},
	report: {
		open: "Laporkan masalah terjemahan",
		intro: "Laporan dikirim ke Shyden dan dihapus setelah ditangani.",
		quoteLabel: "Kata mana yang salah?",
		quoteHint: "Mulai mengetik lalu pilih kata-katanya dari daftar, atau salin dari halaman.",
		suggestionLabel: "Seharusnya tertulis apa? (opsional)",
		noteLabel: "Ada hal lain? (opsional)",
		personalDetailsHint: "Jangan sertakan nama atau detail kontak.",
		honeypotLabel: "Biarkan kolom ini kosong",
		send: "Kirim laporan",
		sent: "Terima kasih. Laporan Anda telah dikirim.",
		notFound: "Kata-kata itu tidak ada di halaman ini. Pilih dari daftar, atau salin bagian yang lebih pendek tanpa nama atau angka.",
		rejected: "Laporan itu tidak dapat dikirim. Silakan periksa formulir dan coba lagi.",
		failed: "Terjadi kesalahan dan laporan Anda tidak terkirim. Silakan coba lagi nanti.",
		formFull: "Terima kasih atas bantuannya. Formulir ini telah menerima laporan sebanyak yang dapat ditampung untuk saat ini, sehingga laporan ini tidak terkirim. Silakan coba lagi nanti.",
		connectionFull: "Terima kasih atas bantuannya. Untuk menjaga keandalan formulir ini, setiap koneksi internet hanya dapat mengirimkan sejumlah laporan tertentu, dan koneksi Anda telah mencapai batas tersebut. Laporan dari pengguna lain yang menggunakan koneksi yang sama juga dihitung dalam batas tersebut. Silakan coba lagi nanti."
	}
};
/**
* zh — generated from siteEn and the DeepL cache (#22). Machine output is a
* FIRST DRAFT: checked for structure, not for fluency. See the review list on
* the issue.
*/
var siteZh = {
	nav: {
		shytalk: "ShyTalk",
		yaweloIdle: "Yawelo Idle",
		tools: "工具",
		contact: "联系"
	},
	menuLabel: "切换导航菜单",
	themeDarkMode: "深色模式",
	skipToContent: "跳转至正文",
	home: {
		title: "Shyden — 精心制作的小巧软件",
		description: "精心打造的小巧软件。即将推出：ShyTalk——通过口语练习学习语言的实时房间，以及 Yawelo Idle——一款用于学习语言的放置类游戏。",
		heroHeading: "Shyden 精心开发小型软件。",
		heroLead: "即将推出：两种全新的语言学习方式。你可以在 ShyTalk 的实时房间里畅所欲言，或者通过 Yawelo Idle 这款放置类游戏边玩边学——在这款游戏中，你学会的每一个单词都能让你走得更远。",
		exploreShytalk: "了解 ShyTalk",
		exploreYaweloIdle: "了解 Yawelo Idle",
		opensAt: "打开",
		comingSoon: "即将推出",
		shytalkKicker: "通过交谈学习",
		shytalkBody: "在实时房间里坐下来开口说——和正在学你语言的人交流，或者在想要更有条理时，参加由真人老师带的免费课程。",
		shytalkFeature1: "实时语音房间，最多八个座位",
		shytalkFeature2: "申请一个座位，或者先听着，等你准备好",
		shytalkFeature3: "由真人老师带的免费课程",
		shytalkFeature4: "有人管理、按年龄分区，为友善而设计",
		shytalkShotAlt: "ShyTalk 应用在手机上显示一个实时语音房间，座位上有人，下面是房间聊天。",
		visitShytalk: "访问 ShyTalk 网站",
		yaweloIdleKicker: "通过游戏学习",
		yaweloIdleBody: "一款学习真实语言的放置类游戏。穿越印度尼西亚群岛，或踏遍英语世界，你学到的单词会为游戏提供动力。",
		yaweloIdleFeature1: "从英语学习印尼语，或从印尼语学习英语",
		yaweloIdleFeature2: "复习一个单词，它就会变得更牢固",
		yaweloIdleFeature3: "无广告、无能量计时器、无付费解锁",
		yaweloIdleFeature4: "哪怕错过一天，也不会有什么损失。没人会被强迫学习。",
		visitYaweloIdle: "访问 Yawelo Idle 网站",
		yaweloIdleVideoName: "Yawelo Idle 的 10 秒预告片",
		yaweloIdleVideoShows: "视频内容",
		yaweloIdleVideoDescription: "一段10秒的预告片，配有音乐但无旁白。“通过游戏学习”和“即将推出”出现在发光的青绿色电路图案上，引出 Yawelo Idle。随后画面一分为二：一侧是伦敦，有大本钟和红色巴士；另一侧是热带海岸，有火山和棕榈树，画面上写着“选择你的语言：印尼语或英语”。接着，三句印尼语短语与对应的英语并排出现：selamat pagi（早上好）、terima kasih（谢谢）、selamat datang（欢迎）。随后是四项承诺：无广告、无能量计时器、无付费解锁，以及哪怕错过一天也不会有什么损失。预告片以“Yawelo Idle，即将推出”、网址 yaweloidle.com 以及“由 Shyden 制作，shyden.co.uk”收尾。",
		toolsHeading: "等待期间，先试试这些。",
		toolsLead: "两款工具，即开即用。免费、无需注册，现在就能用。",
		toolBadge: "已上线",
		workCalculatorsTitle: "YeeTalk 计算器",
		workCalculatorsBody: "算出 YeeTalk 的 glory points 目标背后的金币、bean 和礼物价值，或一份礼物在收到后能带来什么。",
		openCalculators: "打开计算器",
		workClassroomTitle: "课堂小组创建器",
		workClassroomBody: "输入或导入班级名单，几秒钟内即可生成公平、随机的分组。专为教师设计，永久免费。",
		openClassroom: "打开小组创建器",
		getInTouch: "取得联系",
		pauseMotion: "暂停动画"
	},
	notFound: {
		title: "页面未找到 — Shyden",
		description: "您要查找的页面不存在。",
		heading: "页面未找到",
		body: "该页面不存在。",
		backHome: "返回首页"
	},
	support: {
		title: "支持 — Shyden",
		description: "请向 Shyden Labs 提交关于任何产品的疑问、问题或想法。",
		heading: "支持",
		intro: "对 Shyden Labs 的任何产品有疑问、问题或建议吗？请在此发送消息，回复将通过电子邮件发送。"
	},
	legal: {
		privacy: "隐私",
		englishOnly: "本页面仅提供英文版本。"
	},
	calculators: {
		title: "YeeTalk 计算器 — Shyden",
		description: "在浏览器中即时计算 YeeTalk 的 glory points、金币、bean 和礼物价值。",
		forYeetalk: "适用于 YeeTalk ↗",
		heading: "YeeTalk 计算器",
		lead: "两款辅助 YeeTalk 应用内送礼功能的工具，由 Shyden 开发。可算出达到 glory points 目标需要什么，或一份礼物在收到后价值多少。",
		needsJs: "此计算器需要启用 JavaScript。",
		errors: {
			empty: "请输入一个数字。",
			notWhole: "请输入一个整数。",
			zero: "请输入一个大于零的数字。",
			tooLarge: "这个数字太大了。"
		},
		glory: {
			heading: "Glory Points 计算器",
			howToHeading: "如何使用",
			howToSteps: [
				"请在下方框中输入您想达到的 glory points。",
				"选择“计算”——或按 Enter 键。",
				"即可看到达到该目标所需的确切金币、bean 和礼物总价值。"
			],
			inputLabel: "Glory points",
			calculate: "计算",
			resultLine: (coins, beans, gift) => `${coins} 金币 → ${beans} bean → ${gift} 礼物总价值`,
			assumptions: "假设每 1 点需 1 枚金币，每个 bean 可兑换 0.9 枚金币，且礼物按 40% 的比例兑换成 bean。"
		},
		gift: {
			heading: "礼物价值计算器",
			howToHeading: "如何使用",
			howToSteps: [
				"请在下方框中输入礼物的价值。",
				"选择“计算”——或按 Enter 键。",
				"读取礼物所给的 bean 数量，以及这些 bean 可兑换的金币数量。"
			],
			inputLabel: "礼物价值",
			calculate: "计算",
			resultLine: (gift, beans, coins) => `${gift} 礼物价值 → ${beans} bean → ${coins} 金币`,
			assumptions: "假设礼物按 40% 的比率转换为 bean，每个 bean 可兑换 0.9 枚金币，bean 和金币的数量均向下取整至整数。"
		}
	},
	language: {
		label: "语言",
		betaLabel: "测试版翻译",
		betaNotice: "翻译内容可能不准确。如果您发现错误，请报告。"
	},
	report: {
		open: "报告翻译问题",
		intro: "报告将发送至Shyden，处理完毕后即会删除。",
		quoteLabel: "哪些文字有误？",
		quoteHint: "开始输入并从列表中选择这些文字，或从页面上复制。",
		suggestionLabel: "应该怎么写？（可选）",
		noteLabel: "还有其他要补充的吗？（可选）",
		personalDetailsHint: "请勿填写姓名或联系方式。",
		honeypotLabel: "请将此栏留空",
		send: "发送报告",
		sent: "谢谢。您的报告已发送。",
		notFound: "这页上没有这些词。请从列表中选择，或者复制一段较短的文字，其中不能包含任何人名或数字。",
		rejected: "该报告无法发送。请检查表单后重试。",
		failed: "出现问题，您的报告未能发送。请稍后再试。",
		formFull: "感谢您的帮助。该表单目前已接收了其能处理的最大数量的报告，因此此条报告未被发送。请稍后再试。",
		connectionFull: "感谢您的帮助。为了确保本表单的可靠性，每个互联网连接发送的报告数量有限，而您的连接已达到该上限。使用同一网络连接的其他用户发送的报告也会计入该上限。请稍后再试。"
	}
};
/**
* vi — generated from siteEn and the DeepL cache (#22). Machine output is a
* FIRST DRAFT: checked for structure, not for fluency. See the review list on
* the issue.
*/
var siteVi = {
	nav: {
		shytalk: "ShyTalk",
		yaweloIdle: "Yawelo Idle",
		tools: "Công cụ",
		contact: "Liên hệ"
	},
	menuLabel: "Mở hoặc đóng menu điều hướng",
	themeDarkMode: "Chế độ tối",
	skipToContent: "Chuyển thẳng đến nội dung",
	home: {
		title: "Shyden — phần mềm nhỏ, được phát triển với sự tận tâm",
		description: "Phần mềm nhỏ, được phát triển với sự tận tâm. Sắp ra mắt: ShyTalk – các phòng trực tuyến giúp bạn học ngôn ngữ thông qua việc thực hành nói, và Yawelo Idle – một trò chơi nhàn rỗi giúp bạn học ngôn ngữ.",
		heroHeading: "Shyden phát triển các phần mềm nhỏ với sự tận tâm.",
		heroLead: "Sắp ra mắt: hai phương pháp học ngoại ngữ hoàn toàn mới. Hãy tham gia trò chuyện trong các phòng trò chuyện trực tiếp của ShyTalk, hoặc vừa chơi vừa học với Yawelo Idle – một trò chơi nhàn rỗi, nơi mỗi từ vựng bạn học được sẽ giúp bạn tiến xa hơn.",
		exploreShytalk: "Khám phá ShyTalk",
		exploreYaweloIdle: "Khám phá Yawelo Idle",
		opensAt: "mở",
		comingSoon: "Sắp ra mắt",
		shytalkKicker: "Học qua giao tiếp",
		shytalkBody: "Nhận một chỗ ngồi trong phòng trực tuyến và bắt đầu nói — với những người đang học ngôn ngữ của bạn, hoặc trong một buổi học miễn phí cùng giáo viên thật khi bạn muốn có cấu trúc hơn.",
		shytalkFeature1: "Phòng âm thanh trực tuyến với tối đa tám chỗ ngồi",
		shytalkFeature2: "Xin một chỗ ngồi, hoặc cứ nghe cho đến khi bạn sẵn sàng",
		shytalkFeature3: "Buổi học miễn phí cùng giáo viên thật",
		shytalkFeature4: "Có người điều hành, phân tách theo độ tuổi, và được xây dựng để luôn thân thiện",
		shytalkShotAlt: "Ứng dụng ShyTalk trên điện thoại, hiển thị một phòng âm thanh trực tuyến với những người trên các chỗ ngồi và khung trò chuyện của phòng ở bên dưới.",
		visitShytalk: "Truy cập trang ShyTalk",
		yaweloIdleKicker: "Học qua trò chơi",
		yaweloIdleBody: "Một trò chơi nhàn rỗi giúp học ngôn ngữ thực tế. Hãy bắt đầu hành trình khám phá quần đảo Indonesia hoặc thế giới nói tiếng Anh, và chính những từ vựng bạn thu thập được sẽ là động lực cho trò chơi.",
		yaweloIdleFeature1: "Học tiếng Indonesia từ tiếng Anh, hoặc học tiếng Anh từ tiếng Indonesia",
		yaweloIdleFeature2: "Hãy ôn lại một từ và nó sẽ trở nên vững chắc hơn",
		yaweloIdleFeature3: "Không có quảng cáo, không có bộ hẹn giờ năng lượng, không có tiến trình phải trả phí",
		yaweloIdleFeature4: "Bỏ lỡ một ngày cũng chẳng mất mát gì. Không ai bị ép buộc phải học cả.",
		visitYaweloIdle: "Truy cập trang Yawelo Idle",
		yaweloIdleVideoName: "Đoạn giới thiệu 10 giây về Yawelo Idle",
		yaweloIdleVideoShows: "Nội dung của video",
		yaweloIdleVideoDescription: "Một đoạn giới thiệu dài 10 giây có nhạc nền và không có lời thoại. “Học qua trò chơi” và “Sắp ra mắt” giới thiệu Yawelo Idle trên nền họa tiết mạch điện màu xanh lục lam phát sáng. Tiếp theo là cảnh chia đôi: một bên là London với tháp Big Ben và chiếc xe buýt màu đỏ, bên kia là bờ biển nhiệt đới với núi lửa và những cây cọ, kèm dòng chữ “Chọn ngôn ngữ của bạn: tiếng Indonesia hoặc tiếng Anh”. Sau đó, ba cụm từ tiếng Indonesia xuất hiện bên cạnh nghĩa tiếng Anh: selamat pagi (chào buổi sáng), terima kasih (cảm ơn), selamat datang (chào mừng). Tiếp theo là bốn cam kết: không có quảng cáo, không có bộ hẹn giờ năng lượng, không có tiến trình phải trả phí, và bỏ lỡ một ngày cũng chẳng mất gì. Video kết thúc với dòng chữ “Yawelo Idle, sắp ra mắt”, địa chỉ yaweloidle.com và “bởi Shyden, shyden.co.uk”.",
		toolsHeading: "Trong lúc chờ, hãy thử những công cụ này.",
		toolsLead: "Hai công cụ, sẵn sàng sử dụng. Miễn phí, không cần đăng ký và đang hoạt động ngay bây giờ.",
		toolBadge: "Đang hoạt động",
		workCalculatorsTitle: "Máy tính YeeTalk",
		workCalculatorsBody: "Tính số xu, bean và giá trị quà tặng đằng sau mục tiêu glory points của YeeTalk, hoặc một món quà mang lại gì sau khi được nhận.",
		openCalculators: "Mở các công cụ tính",
		workClassroomTitle: "Trình tạo nhóm trong lớp học",
		workClassroomBody: "Nhập hoặc tải lên danh sách lớp và nhận các nhóm ngẫu nhiên, công bằng chỉ trong vài giây. Dành cho giáo viên, miễn phí mãi mãi.",
		openClassroom: "Mở trình tạo nhóm",
		getInTouch: "Liên hệ",
		pauseMotion: "Tạm dừng chuyển động"
	},
	notFound: {
		title: "Không tìm thấy trang — Shyden",
		description: "Trang bạn đang tìm kiếm không tồn tại.",
		heading: "Không tìm thấy trang",
		body: "Trang đó không tồn tại.",
		backHome: "Quay lại trang chủ"
	},
	support: {
		title: "Hỗ trợ — Shyden",
		description: "Hãy gửi cho Shyden Labs một câu hỏi, một vấn đề hoặc một ý tưởng liên quan đến bất kỳ sản phẩm nào.",
		heading: "Hỗ trợ",
		intro: "Bạn có thắc mắc, vấn đề hay ý tưởng nào về bất kỳ sản phẩm nào của Shyden Labs không? Hãy gửi tin nhắn tại đây, câu trả lời sẽ được gửi qua email."
	},
	legal: {
		privacy: "Quyền riêng tư",
		englishOnly: "Trang này chỉ có sẵn bằng tiếng Anh."
	},
	calculators: {
		title: "Máy tính YeeTalk — Shyden",
		description: "Tính glory points, xu, bean và giá trị quà tặng trên YeeTalk — ngay lập tức, ngay trên trình duyệt của bạn.",
		forYeetalk: "Dành cho YeeTalk ↗",
		heading: "Máy tính YeeTalk",
		lead: "Hai công cụ hỗ trợ cho tính năng tặng quà trong ứng dụng YeeTalk, do Shyden phát triển. Tính xem cần những gì để đạt mục tiêu glory points, hoặc một món quà có giá trị bao nhiêu sau khi được nhận.",
		needsJs: "Trình tính này cần bật JavaScript.",
		errors: {
			empty: "Vui lòng nhập một số.",
			notWhole: "Vui lòng nhập một số nguyên.",
			zero: "Hãy nhập một số lớn hơn 0.",
			tooLarge: "Con số đó quá lớn."
		},
		glory: {
			heading: "Máy tính Glory Points",
			howToHeading: "Cách sử dụng",
			howToSteps: [
				"Hãy nhập số glory points mà bạn muốn đạt được vào ô bên dưới.",
				"Chọn “Tính toán” — hoặc nhấn phím Enter.",
				"Xem chính xác số xu, bean và tổng giá trị quà tặng mà bạn cần để đạt được mục tiêu đó."
			],
			inputLabel: "Glory points",
			calculate: "Tính toán",
			resultLine: (coins, beans, gift) => `${coins} xu → ${beans} bean → ${gift} tổng giá trị quà tặng`,
			assumptions: "Giả định mỗi điểm tương ứng với 1 xu, mỗi bean tương ứng với 0,9 xu, và quà tặng được quy đổi thành bean theo tỷ lệ 40%."
		},
		gift: {
			heading: "Máy tính giá trị quà tặng",
			howToHeading: "Cách sử dụng",
			howToSteps: [
				"Hãy nhập giá trị của món quà vào ô bên dưới.",
				"Chọn “Tính toán” — hoặc nhấn phím Enter.",
				"Hãy đọc số bean mà món quà mang lại và số xu mà những bean đó có thể đổi lấy."
			],
			inputLabel: "Giá trị quà tặng",
			calculate: "Tính toán",
			resultLine: (gift, beans, coins) => `${gift} giá trị quà tặng → ${beans} bean → ${coins} xu`,
			assumptions: "Giả định rằng quà tặng được quy đổi thành bean với tỷ lệ 40% và mỗi bean có thể đổi lấy 0,9 xu, số lượng bean và xu được làm tròn xuống thành số nguyên."
		}
	},
	language: {
		label: "Ngôn ngữ",
		betaLabel: "bản dịch beta",
		betaNotice: "Các bản dịch có thể không chính xác. Nếu bạn phát hiện lỗi, vui lòng báo cáo."
	},
	report: {
		open: "Báo lỗi bản dịch",
		intro: "Báo cáo được gửi đến Shyden và sẽ bị xóa sau khi được xử lý.",
		quoteLabel: "Những từ nào bị sai?",
		quoteHint: "Hãy bắt đầu nhập và chọn các từ trong danh sách, hoặc sao chép chúng từ trang.",
		suggestionLabel: "Nên viết như thế nào? (không bắt buộc)",
		noteLabel: "Còn điều gì khác không? (không bắt buộc)",
		personalDetailsHint: "Vui lòng không ghi tên hoặc thông tin liên hệ.",
		honeypotLabel: "Hãy để trống trường này",
		send: "Gửi báo cáo",
		sent: "Cảm ơn bạn. Báo cáo của bạn đã được gửi.",
		notFound: "Những từ đó không có trên trang này. Hãy chọn chúng từ danh sách, hoặc sao chép một đoạn văn ngắn hơn mà không có tên hay số nào.",
		rejected: "Không thể gửi báo cáo đó. Vui lòng kiểm tra biểu mẫu và thử lại.",
		failed: "Đã xảy ra lỗi và báo cáo của bạn chưa được gửi. Vui lòng thử lại sau.",
		formFull: "Cảm ơn bạn đã giúp đỡ. Hiện tại, biểu mẫu này đã nhận đủ số lượng báo cáo tối đa, do đó báo cáo này chưa được gửi đi. Vui lòng thử lại sau.",
		connectionFull: "Cảm ơn bạn đã giúp đỡ. Để đảm bảo tính đáng tin cậy của biểu mẫu này, mỗi kết nối internet chỉ có thể gửi một số lượng báo cáo giới hạn, và kết nối của bạn đã đạt đến giới hạn đó. Các báo cáo từ những người khác sử dụng chung kết nối này cũng được tính vào giới hạn đó. Vui lòng thử lại sau."
	}
};
/**
* th — generated from siteEn and the DeepL cache (#22). Machine output is a
* FIRST DRAFT: checked for structure, not for fluency. See the review list on
* the issue.
*/
var siteTh = {
	nav: {
		shytalk: "ShyTalk",
		yaweloIdle: "Yawelo Idle",
		tools: "เครื่องมือ",
		contact: "ติดต่อ"
	},
	menuLabel: "เปิดหรือปิดเมนูนำทาง",
	themeDarkMode: "โหมดมืด",
	skipToContent: "ไปตรงสู่เนื้อหา",
	home: {
		title: "Shyden — ซอฟต์แวร์ขนาดเล็ก ที่พัฒนาด้วยความใส่ใจ",
		description: "ซอฟต์แวร์ขนาดเล็ก ที่พัฒนาด้วยความใส่ใจ เร็วๆ นี้: ShyTalk — ห้องสนทนาสดเพื่อเรียนรู้ภาษาผ่านการพูด — และ Yawelo Idle — เกมแบบ idle สำหรับการเรียนรู้ภาษา",
		heroHeading: "Shyden พัฒนาซอฟต์แวร์ขนาดเล็ก ด้วยความใส่ใจ",
		heroLead: "เร็วๆ นี้: สองวิธีใหม่ในการเรียนภาษา พูดคุยกันในห้องสนทนาสดของ ShyTalk หรือเล่นเกม Yawelo Idle ซึ่งเป็นเกมแบบ idle ที่ทุกคำที่คุณเรียนรู้จะพาคุณก้าวไปข้างหน้า",
		exploreShytalk: "สำรวจ ShyTalk",
		exploreYaweloIdle: "สำรวจ Yawelo Idle",
		opensAt: "เปิด",
		comingSoon: "เร็วๆ นี้",
		shytalkKicker: "เรียนรู้ผ่านการพูดคุย",
		shytalkBody: "นั่งลงในห้องสนทนาสดแล้วเริ่มพูดคุย — กับคนที่กำลังเรียนภาษาของคุณ หรือในบทเรียนฟรีกับครูตัวจริงเมื่อคุณอยากได้ความเป็นระบบมากขึ้น",
		shytalkFeature1: "ห้องเสียงสดรองรับได้สูงสุดแปดที่นั่ง",
		shytalkFeature2: "ขอที่นั่ง หรือจะฟังไปก่อนจนกว่าคุณจะพร้อม",
		shytalkFeature3: "บทเรียนฟรีกับครูตัวจริง",
		shytalkFeature4: "มีการควบคุมเนื้อหา แบ่งตามช่วงอายุ และสร้างมาให้เป็นมิตรเสมอ",
		shytalkShotAlt: "แอป ShyTalk บนโทรศัพท์ แสดงห้องเสียงสดที่มีผู้คนอยู่บนที่นั่งและแชตของห้องอยู่ด้านล่าง",
		visitShytalk: "เยี่ยมชมเว็บไซต์ ShyTalk",
		yaweloIdleKicker: "เรียนรู้ผ่านการเล่น",
		yaweloIdleBody: "เกมแบบ idle สำหรับการเรียนรู้ภาษาจริง เดินทางผ่านหมู่เกาะอินโดนีเซีย หรือทั่วโลกที่ใช้ภาษาอังกฤษ และคำศัพท์ที่คุณเก็บรวบรวมได้จะช่วยให้เกมดำเนินไป",
		yaweloIdleFeature1: "เรียนภาษาอินโดนีเซียจากภาษาอังกฤษ หรือเรียนภาษาอังกฤษจากภาษาอินโดนีเซีย",
		yaweloIdleFeature2: "ทบทวนคำหนึ่ง และคำนั้นจะยิ่งแข็งแกร่งขึ้น",
		yaweloIdleFeature3: "ไม่มีโฆษณา ไม่มีตัวจับเวลาพลังงาน ไม่มีความคืบหน้าที่ต้องจ่ายเงิน",
		yaweloIdleFeature4: "พลาดไปหนึ่งวัน ก็ไม่เสียอะไรเลย ไม่มีใครถูกบังคับให้เรียน",
		visitYaweloIdle: "เยี่ยมชมเว็บไซต์ Yawelo Idle",
		yaweloIdleVideoName: "คลิปตัวอย่าง 10 วินาทีของ Yawelo Idle",
		yaweloIdleVideoShows: "เนื้อหาในวิดีโอ",
		yaweloIdleVideoDescription: "คลิปตัวอย่าง 10 วินาที มีเพลงประกอบและไม่มีเสียงพูด เริ่มด้วยข้อความ 'เรียนรู้ผ่านการเล่น' และ 'เร็วๆ นี้' บนลายวงจรสีเขียวอมฟ้าที่เรืองแสง เพื่อแนะนำเกม Yawelo Idle ตามมาด้วยฉากที่แบ่งเป็นสองฝั่ง: ฝั่งหนึ่งเป็นกรุงลอนดอน มีบิ๊กเบนและรถบัสสีแดง อีกฝั่งเป็นชายฝั่งเขตร้อนที่มีภูเขาไฟและต้นปาล์ม พร้อมข้อความ 'เลือกภาษาของคุณ: ภาษาอินโดนีเซียหรือภาษาอังกฤษ' จากนั้นวลีภาษาอินโดนีเซียสามวลีปรากฏขึ้นข้างคำภาษาอังกฤษ: selamat pagi (อรุณสวัสดิ์), terima kasih (ขอบคุณ), selamat datang (ยินดีต้อนรับ) ตามมาด้วยคำสัญญาสี่ข้อ: ไม่มีโฆษณา ไม่มีตัวจับเวลาพลังงาน ไม่มีความคืบหน้าที่ต้องจ่ายเงิน และพลาดไปหนึ่งวันก็ไม่เสียอะไรเลย วิดีโอจบด้วยข้อความ 'Yawelo Idle, เร็วๆ นี้' ที่อยู่เว็บไซต์ yaweloidle.com และ 'โดย Shyden, shyden.co.uk'",
		toolsHeading: "ระหว่างที่รอ ลองสิ่งเหล่านี้ดู",
		toolsLead: "เครื่องมือสองตัว พร้อมใช้งาน ใช้ฟรี ไม่ต้องสมัคร และใช้งานได้ทันที",
		toolBadge: "พร้อมใช้งาน",
		workCalculatorsTitle: "เครื่องคำนวณ YeeTalk",
		workCalculatorsBody: "คำนวณจำนวนเหรียญ จำนวน bean และมูลค่าของขวัญที่อยู่เบื้องหลังเป้าหมาย glory points ของ YeeTalk หรือสิ่งที่ได้จากของขวัญชิ้นหนึ่งเมื่อได้รับแล้ว",
		openCalculators: "เปิดเครื่องคำนวณ",
		workClassroomTitle: "เครื่องมือสร้างกลุ่มในห้องเรียน",
		workClassroomBody: "พิมพ์หรือนำเข้ารายชื่อชั้นเรียน และรับกลุ่มที่ยุติธรรมและสุ่มภายในไม่กี่วินาที ออกแบบมาสำหรับครู ใช้ฟรีตลอดไป",
		openClassroom: "เปิดเครื่องมือสร้างกลุ่ม",
		getInTouch: "ติดต่อ",
		pauseMotion: "หยุดภาพเคลื่อนไหว"
	},
	notFound: {
		title: "ไม่พบหน้า — Shyden",
		description: "หน้าเว็บที่คุณกำลังค้นหาไม่มีอยู่",
		heading: "ไม่พบหน้า",
		body: "หน้านั้นไม่มีอยู่",
		backHome: "กลับสู่หน้าหลัก"
	},
	support: {
		title: "การสนับสนุน — Shyden",
		description: "ส่งคำถาม ปัญหา หรือความคิดเห็นเกี่ยวกับผลิตภัณฑ์ใด ๆ ไปยัง Shyden Labs",
		heading: "การสนับสนุน",
		intro: "มีคำถาม ปัญหา หรือความคิดเห็นเกี่ยวกับผลิตภัณฑ์ใด ๆ ของ Shyden Labs ไหม? ส่งข้อความที่นี่ แล้วคำตอบจะส่งถึงทางอีเมล"
	},
	legal: {
		privacy: "ความเป็นส่วนตัว",
		englishOnly: "หน้านี้มีเฉพาะภาษาอังกฤษเท่านั้น"
	},
	calculators: {
		title: "เครื่องคำนวณ YeeTalk — Shyden",
		description: "คำนวณ glory points, เหรียญ, bean และมูลค่าของขวัญของ YeeTalk — ทันที ในเบราว์เซอร์ของคุณ",
		forYeetalk: "สำหรับ YeeTalk ↗",
		heading: "เครื่องคำนวณ YeeTalk",
		lead: "เครื่องมือช่วยสองชิ้นสำหรับระบบส่งของขวัญภายในแอป YeeTalk พัฒนาโดย Shyden ใช้คำนวณว่าต้องมีอะไรบ้างจึงจะถึงเป้าหมาย glory points หรือของขวัญชิ้นหนึ่งมีมูลค่าเท่าไรเมื่อได้รับแล้ว",
		needsJs: "เครื่องคำนวณนี้ต้องเปิด JavaScript ไว้",
		errors: {
			empty: "กรุณาป้อนตัวเลข",
			notWhole: "กรุณาป้อนตัวเลขเต็ม",
			zero: "กรอกตัวเลขที่มากกว่าศูนย์",
			tooLarge: "ตัวเลขนั้นใหญ่เกินไป"
		},
		glory: {
			heading: "เครื่องคำนวณ Glory Points",
			howToHeading: "วิธีใช้",
			howToSteps: [
				"กรอกจำนวน glory points ที่คุณต้องการให้ถึงลงในช่องด้านล่าง",
				"เลือก \"คำนวณ\" — หรือกด Enter",
				"ดูจำนวนเหรียญและ bean ที่แน่นอน รวมถึงมูลค่ารวมของของขวัญที่คุณต้องใช้เพื่อให้ถึงเป้าหมายนั้น"
			],
			inputLabel: "Glory points",
			calculate: "คำนวณ",
			resultLine: (coins, beans, gift) => `${coins} เหรียญ → ${beans} bean → ${gift} มูลค่ารวมของของขวัญ`,
			assumptions: "สมมติว่า 1 คะแนนเท่ากับ 1 เหรียญ, 0.9 เหรียญต่อ bean และของขวัญจะถูกแปลงเป็น bean ในอัตรา 40%"
		},
		gift: {
			heading: "เครื่องคำนวณมูลค่าของขวัญ",
			howToHeading: "วิธีใช้",
			howToSteps: [
				"กรอกมูลค่าของของขวัญลงในช่องด้านล่าง",
				"เลือก \"คำนวณ\" — หรือกด Enter",
				"อ่านจำนวน bean ที่ของขวัญให้ และจำนวนเหรียญที่ bean เหล่านั้นแลกได้"
			],
			inputLabel: "มูลค่าของขวัญ",
			calculate: "คำนวณ",
			resultLine: (gift, beans, coins) => `${gift} มูลค่าของขวัญ → ${beans} bean → ${coins} เหรียญ`,
			assumptions: "สมมติว่าของขวัญจะแปลงเป็น bean ในอัตรา 40% และแต่ละ bean แลกได้ 0.9 เหรียญ โดยจะปัดลงเป็นจำนวนเต็มของ bean และเหรียญ"
		}
	},
	language: {
		label: "ภาษา",
		betaLabel: "คำแปลเวอร์ชันเบต้า",
		betaNotice: "การแปลอาจไม่ถูกต้อง หากพบข้อผิดพลาด โปรดแจ้งให้ทราบ"
	},
	report: {
		open: "แจ้งปัญหาคำแปล",
		intro: "รายงานจะถูกส่งถึง Shyden และจะถูกลบเมื่อดำเนินการเรียบร้อยแล้ว",
		quoteLabel: "คำใดที่ไม่ถูกต้อง",
		quoteHint: "เริ่มพิมพ์แล้วเลือกคำจากรายการ หรือคัดลอกจากหน้านี้",
		suggestionLabel: "ควรเขียนว่าอย่างไร (ไม่บังคับ)",
		noteLabel: "มีอะไรเพิ่มเติมไหม (ไม่บังคับ)",
		personalDetailsHint: "โปรดอย่าใส่ชื่อหรือข้อมูลติดต่อ",
		honeypotLabel: "เว้นช่องนี้ว่างไว้",
		send: "ส่งรายงาน",
		sent: "ขอบคุณ รายงานของคุณถูกส่งแล้ว",
		notFound: "คำเหล่านั้นไม่มีอยู่ในหน้านี้ ให้เลือกจากรายชื่อ หรือคัดลอกข้อความที่สั้นกว่า ซึ่งไม่มีชื่อหรือตัวเลขใดๆ",
		rejected: "ไม่สามารถส่งรายงานนั้นได้ โปรดตรวจสอบแบบฟอร์มแล้วลองอีกครั้ง",
		failed: "เกิดข้อผิดพลาด รายงานของคุณยังไม่ได้ส่ง โปรดลองอีกครั้งในภายหลัง",
		formFull: "ขอบคุณสำหรับความช่วยเหลือของคุณ แบบฟอร์มนี้ได้รับรายงานครบตามจำนวนที่รับได้ชั่วคราวแล้ว ดังนั้นรายงานนี้จึงไม่ถูกส่งไป โปรดลองอีกครั้งในภายหลัง",
		connectionFull: "ขอบคุณสำหรับความช่วยเหลือของคุณ เพื่อรักษาความน่าเชื่อถือของแบบฟอร์มนี้ แต่ละการเชื่อมต่ออินเทอร์เน็ตสามารถส่งรายงานได้เพียงจำนวนจำกัด และการเชื่อมต่อของคุณได้ถึงขีดจำกัดแล้ว รายงานจากผู้ใช้อื่น ๆ ที่ใช้การเชื่อมต่อเดียวกันก็ถูกนับรวมในขีดจำกัดนี้ด้วย โปรดลองอีกครั้งในภายหลัง"
	}
};
/**
* The tables and the lookup live in `./index`, beside `getStrings`.
*
* This file used to end with `SITE_TABLE` and `getSiteStrings`, which meant
* importing `isLocale`/`DEFAULT_LOCALE` as VALUES from `./index` -- and that
* one import is why `scripts/i18n-translate.mjs` could not read this
* catalogue: the harness runs under plain Node, which resolves neither an
* extensionless `./index` nor the tree behind it, so every site string
* (header, footer, homepage, 404) was invisible to the translator while
* en.ts, which imports nothing, was not. #22 moved the lookup rather than
* duplicating `isLocale` here, so there is still exactly one place that
* decides what a locale is. This file is now pure data, like en.ts and id.ts.
*/
// src/lib/i18n/locales.ts
/**
* The locales the site serves, in a module of their own.
*
* Separate from `index.ts` so that `metadata.ts` and `index.ts` can both
* depend on these without depending on each other: `getStrings` reads
* `LOCALE_METADATA` for the `Intl` tag its messages format with (#136), and
* `metadata.ts` falls back to `DEFAULT_LOCALE`. `index.ts` re-exports all
* three, so no importer changes.
*/
/** English first: it is the default and lives at the unprefixed route. */
var LOCALES = [
	"en",
	"id",
	"zh",
	"vi",
	"th"
];
/**
* The locale served without a URL prefix, by construction the first in LOCALES.
*
* Named rather than written as the literal `'en'` in six places: the default
* being English is a routing decision, not a fact about the English language,
* and every `=== 'en'` was a place a reader had to infer that.
*/
var DEFAULT_LOCALE = LOCALES[0];
// src/lib/i18n/message.ts
var MessageSyntaxError = class extends Error {
	template;
	index;
	constructor(reason, template, index) {
		super(`${reason} (at ${index} in ${JSON.stringify(template)})`);
		this.name = "MessageSyntaxError";
		this.template = template;
		this.index = index;
	}
};
var PLURAL_CATEGORIES = /* @__PURE__ */ new Set([
	"zero",
	"one",
	"two",
	"few",
	"many",
	"other"
]);
var NAME = /[A-Za-z_]\w*/y;
var EXACT_KEY = /=\d+/y;
var SELECT_KEY = /[A-Za-z0-9_-]+/y;
var Parser = class {
	index = 0;
	template;
	constructor(template) {
		this.template = template;
	}
	parse() {
		const parts = this.parts(false);
		if (this.index < this.template.length) this.fail("unmatched \"}\"");
		return parts;
	}
	/** Parts up to the end of input, or up to a `}` this level does not own. */
	parts(inPlural) {
		const parts = [];
		let text = "";
		const flush = () => {
			if (text) parts.push({
				kind: "text",
				text
			});
			text = "";
		};
		while (this.index < this.template.length) {
			const char = this.template[this.index];
			if (char === "}") break;
			if (char === "{") {
				flush();
				parts.push(this.slot());
			} else if (char === "#" && inPlural) {
				flush();
				parts.push({ kind: "count" });
				this.index += 1;
			} else {
				text += char;
				this.index += 1;
			}
		}
		flush();
		return parts;
	}
	slot() {
		const open = this.index;
		this.index += 1;
		this.skipSpace();
		const name = this.match(NAME) ?? this.fail("expected a slot name");
		this.skipSpace();
		const next = this.template[this.index];
		if (next === "}") {
			this.index += 1;
			return {
				kind: "value",
				name
			};
		}
		if (next !== ",") this.fail("unterminated slot", open);
		this.index += 1;
		this.skipSpace();
		const kind = this.match(NAME);
		if (kind !== "plural" && kind !== "select") this.fail(`unsupported format ${JSON.stringify(kind ?? "")}`);
		this.skipSpace();
		if (this.template[this.index] !== ",") this.fail(`expected "," after ${kind}`);
		this.index += 1;
		const branches = /* @__PURE__ */ new Map();
		for (;;) {
			this.skipSpace();
			if (this.template[this.index] === "}") break;
			if (this.index >= this.template.length) this.fail("unterminated slot", open);
			const keyAt = this.index;
			const key = (kind === "plural" ? this.match(EXACT_KEY) ?? this.match(NAME) : this.match(SELECT_KEY)) ?? this.fail("expected a branch key");
			if (kind === "plural" && !key.startsWith("=") && !PLURAL_CATEGORIES.has(key)) this.fail(`"${key}" is not a CLDR plural category`, keyAt);
			if (branches.has(key)) this.fail(`branch "${key}" is given twice`, keyAt);
			this.skipSpace();
			if (this.template[this.index] !== "{") this.fail(`branch "${key}" has no body`, keyAt);
			this.index += 1;
			const body = this.parts(kind === "plural");
			if (this.template[this.index] !== "}") this.fail(`branch "${key}" is unterminated`, keyAt);
			this.index += 1;
			branches.set(key, body);
		}
		this.index += 1;
		if (!branches.has("other")) this.fail(`${kind} needs an "other" branch`, open);
		return {
			kind,
			name,
			branches
		};
	}
	match(pattern) {
		pattern.lastIndex = this.index;
		const found = pattern.exec(this.template);
		if (!found) return void 0;
		this.index += found[0].length;
		return found[0];
	}
	skipSpace() {
		while (/\s/.test(this.template[this.index] ?? "")) this.index += 1;
	}
	fail(reason, at = this.index) {
		throw new MessageSyntaxError(reason, this.template, at);
	}
};
var parsed = /* @__PURE__ */ new Map();
/**
* A template's parts, parsed once and cached. Throws `MessageSyntaxError`
* for a template this format does not accept.
*/
function parseMessage(template) {
	let parts = parsed.get(template);
	if (!parts) {
		parts = new Parser(template).parse();
		parsed.set(template, parts);
	}
	return parts;
}
/** Whether copy has any slot at all -- the runtime mark of a message. */
var isMessageTemplate = (text) => parseMessage(text).some((part) => part.kind !== "text");
// src/lib/i18n/index.ts
/** Locales that carry a URL prefix -- everything except the default. */
var PREFIXED_LOCALES = LOCALES.filter((l) => l !== DEFAULT_LOCALE);
/**
* Whether a locale's copy is unverified -- true for everything but the default.
*
* Derived, never enumerated. Shyden has no native speakers for any locale
* but English, so "unverified" is a property of the whole non-English set and
* not of four particular codes. A hand-written set would miss the next locale
* added on the day it is added, which is the exact failure behind #24, #49 and
* #60 -- and Indonesian, which is LIVE on production and unverified, is the
* proof the distinction is not academic.
*/
var isBetaLocale = (locale) => locale !== DEFAULT_LOCALE;
/**
* Matches a leading `/<locale>` segment for any PREFIXED locale.
*
* Built from LOCALES rather than written out, because the literal it replaces
* (`/^\/id(?=\/|$)/`) failed silently rather than loudly: with `zh` in
* LOCALES but not in the pattern, `localisePath('/', 'zh')` returned `/id/` --
* the INDONESIAN homepage, served as Chinese, with every existing test green.
*
* The `(?=\/|$)` boundary is load-bearing: without it `/identity-check` parses
* as Indonesian and gets rewritten.
*/
var PREFIX_PATTERN = new RegExp(`^/(${PREFIXED_LOCALES.join("|")})(?=/|$)`);
var CATALOGUES = {
	en,
	id,
	zh,
	vi,
	th
};
var isLocale = (value) => typeof value === "string" && LOCALES.includes(value);
/**
* A locale's tool catalogue as written, every message still a template.
* `getStrings` compiles each message into a function (#136), so a walk over
* its result never sees one and finds fewer entries than the catalogue
* holds. The translation-report table (#97) walks this instead.
*/
var rawCatalogue = (locale) => CATALOGUES[locale];
/**
* Site copy by locale — header, footer, homepage, 404, Glory Points.
*
* Here rather than in `site.ts` since #22: the lookup needs `isLocale` and
* `DEFAULT_LOCALE` as values, and importing them into `site.ts` made that
* file unreadable to `scripts/i18n-translate.mjs`, which runs under plain
* Node. Every site string was therefore invisible to the translator. Beside
* `getStrings` is also simply where its twin belongs: one file decides what a
* locale is and what copy it gets.
*/
var SITE_TABLE = {
	en: siteEn,
	id: siteId,
	zh: siteZh,
	vi: siteVi,
	th: siteTh
};
/** Unknown or absent locale falls back to the default, never throws. */
var getSiteStrings = (locale) => isLocale(locale) ? SITE_TABLE[locale] : SITE_TABLE[DEFAULT_LOCALE];
/**
* The same page in another locale.
*
* Every page needs this for its hreflang links and its language switcher, and
* getting it wrong is the classic i18n bug: a switcher that always dumps the
* visitor on the homepage instead of the page they were reading. English is
* unprefixed, so switching is purely adding or removing a locale segment
* such as `/id`.
*/
function localisePath(pathname, target) {
	const stripped = pathname.replace(PREFIX_PATTERN, "") || "/";
	return target === DEFAULT_LOCALE ? stripped : `/${target}${stripped}`;
}
// src/lib/report-store.ts
/**
* The `reports` table's columns, as `migrations/0001_reports.sql` creates
* them, and `report_counts`', as `0002` does. They live here, not in
* report.ts, because report.ts imports this module: a constant read at load
* time across that cycle would be read before it exists.
*/
var REPORT_COLUMNS = [
	"id",
	"received_at",
	"locale",
	"page",
	"quote",
	"keys",
	"suggestion",
	"note"
];
var COUNT_COLUMNS = [
	"day",
	"counter",
	"count"
];
var COLUMNS = REPORT_COLUMNS.join(", ");
var VALUES = REPORT_COLUMNS.map((_, at) => `?${at + 1}`).join(", ");
var PRUNE = "DELETE FROM report_counts WHERE day <> ?1";
/**
* Reports are kept for a year (Shyden, 2026-11-11, #1140): every write also
* deletes the reports received before the day 365 days earlier.
*/
var RETIRE = "DELETE FROM reports WHERE received_at < ?1";
var KEPT_DAYS = 365;
/** The UTC day (`YYYY-MM-DD`) a report received before is deleted on `day`. */
var retiredBefore = (day) => {
	const at = /* @__PURE__ */ new Date(`${day}T00:00:00Z`);
	at.setUTCDate(at.getUTCDate() - KEPT_DAYS);
	return at.toISOString().slice(0, 10);
};
var INSERT = `INSERT INTO reports (${COLUMNS}) VALUES (${VALUES})`;
var INSERT_WITHIN = `INSERT INTO reports (${COLUMNS}) SELECT ${VALUES}
 WHERE COALESCE((SELECT count FROM report_counts WHERE day = ?9 AND counter = 'all'), 0) < ?10
   AND COALESCE((SELECT count FROM report_counts WHERE day = ?9 AND counter = ?11), 0) < ?12
 RETURNING id`;
var COUNT = `INSERT INTO report_counts (day, counter, count)
 SELECT ?1, ?2, 1 WHERE EXISTS (SELECT 1 FROM reports WHERE id = ?3)
 ON CONFLICT (day, counter) DO UPDATE SET count = count + 1`;
var READ = "SELECT counter, count FROM report_counts WHERE day = ?1 AND counter IN ('all', ?2)";
async function storeReport(db, row, day, count) {
	const prune = db.prepare(PRUNE).bind(day);
	const retire = db.prepare(RETIRE).bind(retiredBefore(day));
	if (!count) {
		await db.batch([
			prune,
			db.prepare(INSERT).bind(...row),
			retire
		]);
		return "sent";
	}
	const id = row[0];
	const { counter, limits } = count;
	const results = await db.batch([
		prune,
		db.prepare(INSERT_WITHIN).bind(...row, day, limits.total, counter, limits.connection),
		db.prepare(COUNT).bind(day, "all", id),
		db.prepare(COUNT).bind(day, counter, id),
		db.prepare(READ).bind(day, counter),
		retire
	]);
	if ((results[1]?.results.length ?? 0) === 1) return "sent";
	return (results[4]?.results.find((result) => result.counter === "all")?.count ?? 0) >= limits.total ? "form-full" : "connection-full";
}
// src/lib/report-limits.ts
/**
* The report form's daily limits (#872): whether they apply, how big they
* are, and the counter a report is counted under. Pure and site-safe: no
* Node API, so workerd and the unit suite run the same code.
*
* Shyden ruled 2026-10-19: Cloudflare variables per environment, off on
* every non-production host unless switched on, always on in production;
* IPv6 counted by its /64, because one line is usually given a whole /64.
*/
var DEFAULT_LIMITS = {
	total: 50,
	connection: 5
};
var MAX_LIMIT = 1e6;
/** A whole number from 1 to MAX_LIMIT, the default when unset or empty, or null. */
function limit(value, fallback) {
	const text = (value ?? "").trim();
	if (text === "") return fallback;
	if (!/^[1-9]\d*$/.test(text)) return null;
	const parsed = Number(text);
	return parsed <= MAX_LIMIT ? parsed : null;
}
function limitsSetting(env, hostname) {
	const total = limit(env.REPORT_LIMIT_TOTAL, DEFAULT_LIMITS.total);
	const connection = limit(env.REPORT_LIMIT_CONNECTION, DEFAULT_LIMITS.connection);
	if (total === null || connection === null) return { kind: "invalid" };
	const on = {
		kind: "on",
		limits: {
			total,
			connection
		}
	};
	if (isProdHostname(hostname)) return on;
	const switched = (env.REPORT_LIMITS ?? "").trim().toLowerCase();
	if (switched === "" || switched === "off") return { kind: "off" };
	return switched === "on" ? on : { kind: "invalid" };
}
var IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
var MAPPED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
var GROUP = /^[0-9a-f]{1,4}$/;
/**
* What one connection holds (AC10): an IPv4 address whole, an IPv6
* address's /64 block. Null for anything that is not an address, so a
* garbled header is refused rather than counted under a shared key.
*/
function connectionOf(address) {
	if (address === null) return null;
	const four = IPV4.exec(address);
	if (four) {
		const octets = four.slice(1).map(Number);
		return octets.every((octet) => octet <= 255) ? octets.join(".") : null;
	}
	const mapped = MAPPED.exec(address);
	if (mapped) return connectionOf(mapped[1]);
	const halves = address.toLowerCase().split("::");
	if (halves.length > 2) return null;
	const groups = (text) => text === "" ? [] : text.split(":");
	const head = groups(halves[0]);
	const tail = halves.length === 2 ? groups(halves[1]) : [];
	const missing = 8 - head.length - tail.length;
	if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
	const full = [
		...head,
		...new Array(halves.length === 2 ? missing : 0).fill("0"),
		...tail
	];
	if (!full.every((group) => GROUP.test(group))) return null;
	return `${full.slice(0, 4).map((group) => group.padStart(4, "0")).join(":")}::/64`;
}
var hex = (bytes) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
/**
* HMAC-SHA-256(secret, `day connection`) as hex (AC3). The day is inside the
* message, so one connection's key differs every day and two days cannot be
* linked; without the secret no key leads back to an address.
*/
async function counterKey(secret, day, connection) {
	const encoder = new TextEncoder();
	const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {
		name: "HMAC",
		hash: "SHA-256"
	}, false, ["sign"]);
	return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(`${day} ${connection}`)));
}
var utcDay = (at) => at.toISOString().slice(0, 10);
/**
* Every value the endpoint's `page` field accepts. `not-found` is the 404
* (#350, spec 14): one path for every locale, one form per translated block.
*/
var PAGE_IDS = [...[
	"home",
	"yeetalk-calculators",
	"classroom-groups",
	"support",
	"privacy"
], "not-found"];
var ELLIPSIS = String.fromCharCode(8230);
/** A private-use character: marks a slot inside a form, and never occurs in copy. */
var SLOT = String.fromCodePoint(57344);
/** Spec section 4's table and section 14. The facts: HomePage reads `.home`, YeetalkCalculatorsPage `.calculators`, ClassroomGroupsPage `getStrings`, SupportPage `.support`, 404.astro `.notFound`. */
var PAGES = {
	home: {
		route: "/",
		localised: true,
		siteSection: "home",
		toolCatalogue: false,
		chrome: true
	},
	"yeetalk-calculators": {
		route: "/yeetalk-calculators",
		localised: true,
		siteSection: "calculators",
		toolCatalogue: false,
		chrome: true
	},
	"classroom-groups": {
		route: "/classroom-groups",
		localised: true,
		toolCatalogue: true,
		chrome: true
	},
	support: {
		route: "/support",
		localised: true,
		siteSection: "support",
		toolCatalogue: false,
		chrome: true
	},
	privacy: {
		route: "/privacy/",
		localised: true,
		toolCatalogue: false,
		chrome: true,
		legal: PRIVACY
	},
	"not-found": {
		route: "/404",
		localised: false,
		siteSection: "notFound",
		toolCatalogue: false,
		chrome: false,
		unshown: /* @__PURE__ */ new Set(["site.notFound.title", "site.notFound.description"])
	}
};
var isPageId = (value) => typeof value === "string" && PAGE_IDS.includes(value);
var pagePath = (page, locale) => PAGES[page].localised ? localisePath(PAGES[page].route, locale) : PAGES[page].route;
/**
* The stem of every id a form draws (`<stem>-quote`, `<stem>-sent`). A page
* whose path names its locale has one form, and keeps `report`. The 404
* carries one per locale on one path, so each carries its locale (spec 14.3).
*/
var reportIdStem = (page, locale) => PAGES[page].localised ? "report" : `report-${locale}`;
/** Chrome: every top-level site entry no single page owns, derived so a new one is offered the day it is added. */
function chromeSections() {
	const owned = /* @__PURE__ */ new Set();
	for (const page of PAGE_IDS) {
		const section = PAGES[page].siteSection;
		if (section) owned.add(section);
	}
	return Object.keys(getSiteStrings(DEFAULT_LOCALE)).filter((section) => !owned.has(section));
}
/** Every form a template can render, slots as SLOT, one per plural or select branch. */
function slotted(parts) {
	let forms = [""];
	for (const part of parts) if (part.kind === "text") forms = forms.map((form) => form + part.text);
	else if (part.kind === "count" || part.kind === "value") forms = forms.map((form) => form + SLOT);
	else {
		const branches = [...part.branches.values()].flatMap(slotted);
		forms = forms.flatMap((form) => branches.map((branch) => form + branch));
	}
	return forms;
}
function formsOf(text, isMessage) {
	const raw = isMessage ? slotted(parseMessage(text)) : [text];
	return [...new Set(raw)].map((form) => {
		const runs = form.split(SLOT);
		return {
			display: runs.join(ELLIPSIS),
			runs
		};
	});
}
var stringsOnly = (leaves) => leaves.filter((leaf) => typeof leaf[1] === "string");
function siteStrings(locale, sections) {
	const table = getSiteStrings(locale);
	return sections.flatMap((section) => stringsOnly(catalogueLeaves(table[section], `site.${section}`)).map(([key, text]) => ({
		key,
		forms: formsOf(text, false)
	})));
}
/** English decides what is a message, and arrays are never compiled (`compileCatalogue`). */
function toolStrings(locale) {
	const english = new Map(catalogueLeaves(rawCatalogue(DEFAULT_LOCALE)));
	return stringsOnly(catalogueLeaves(rawCatalogue(locale))).map(([key, text]) => {
		const reference = english.get(key);
		return {
			key,
			forms: formsOf(text, !key.includes("[") && typeof reference === "string" && isMessageTemplate(reference))
		};
	});
}
/** Every line a legal page shows, headings, date and link words included, as plain forms. */
function legalStrings(page, doc) {
	return [
		doc.title,
		doc.heading,
		doc.updated,
		...doc.sections.map(({ heading }) => heading),
		...legalTexts(doc),
		...[...doc.lead, ...doc.sections.flatMap(({ blocks }) => blocks)].flatMap((block) => block.kind === "p" ? [block.parts] : block.items).flat().flatMap((part) => typeof part === "string" ? [] : [part.text])
	].map((text, at) => ({
		key: `legal.${page}[${at}]`,
		forms: formsOf(text, false)
	}));
}
var tables = /* @__PURE__ */ new Map();
function reportableStrings(page, locale) {
	const cacheKey = `${page}:${locale}`;
	let table = tables.get(cacheKey);
	if (!table) {
		const { siteSection, toolCatalogue, chrome, unshown, legal } = PAGES[page];
		const sections = [...siteSection ? [siteSection] : [], ...chrome ? chromeSections() : []];
		const doc = legal?.[locale];
		table = [
			...doc ? legalStrings(page, doc) : [],
			...toolCatalogue ? toolStrings(locale) : [],
			...siteStrings(locale, sections).filter(({ key }) => !unshown?.has(key))
		];
		tables.set(cacheKey, table);
	}
	return table;
}
var ZERO_WIDTH = /* @__PURE__ */ new Set([
	8203,
	8204,
	8205,
	8288,
	65279
]);
var SINGLE_QUOTES = /* @__PURE__ */ new Set([
	8216,
	8217,
	8218,
	8219,
	8242,
	700,
	65287
]);
var DOUBLE_QUOTES = /* @__PURE__ */ new Set([
	8220,
	8221,
	8222,
	8223,
	8243,
	65282
]);
/** Spec 5's normalisation, applied to the quote and to every form alike. */
function normalise(text, locale) {
	return [...text.normalize("NFC")].filter((ch) => !ZERO_WIDTH.has(ch.codePointAt(0))).map((ch) => {
		const point = ch.codePointAt(0);
		if (SINGLE_QUOTES.has(point)) return "'";
		if (DOUBLE_QUOTES.has(point)) return "\"";
		return ch;
	}).join("").replace(/\s+/gu, " ").trim().toLocaleLowerCase(locale);
}
var segmenters = /* @__PURE__ */ new Map();
/**
* Whether `text` holds at least two characters: graphemes where the runtime
* segments them, code points otherwise (spec 11, assumption 3). It stops at
* the second, because the endpoint asks this once per form (about 200 on
* classroom-groups) of a quote of up to 1000 units, on workerd's CPU budget.
*/
function hasTwoCharacters(text, locale) {
	let units;
	if (typeof Intl.Segmenter === "function") {
		let segmenter = segmenters.get(locale);
		if (!segmenter) {
			segmenter = new Intl.Segmenter(locale, { granularity: "grapheme" });
			segmenters.set(locale, segmenter);
		}
		units = segmenter.segment(text)[Symbol.iterator]();
	} else units = text[Symbol.iterator]();
	return !units.next().done && !units.next().done;
}
/** Rule 3 as an anchored literal scan: each slot a non-empty wildcard, no backtracking. */
function wholeMessage(quote, runs) {
	const first = runs[0];
	const last = runs.at(-1) ?? first;
	if (!quote.startsWith(first) || !quote.endsWith(last)) return false;
	let at = first.length;
	for (const run of runs.slice(1, -1)) {
		const found = quote.indexOf(run, at + 1);
		if (found < 0) return false;
		at = found + run.length;
	}
	return quote.length - last.length >= at + 1;
}
/**
* Spec 5's three rules for one form. Both sides arrive normalised: `needle`
* by `normalise`, the form's runs by normalising them joined on SLOT, so a
* space either side of a slot survives.
*/
function matchesForm(needle, form, locale) {
	if (needle === "") return false;
	if (needle === form.display) return true;
	if (hasTwoCharacters(needle, locale) && form.runs.some((run) => run.includes(needle))) return true;
	return form.runs.length > 1 && hasTwoCharacters(form.runs.join(""), locale) && wholeMessage(needle, form.runs);
}
var normalisedTables = /* @__PURE__ */ new Map();
/** A page's strings with every form normalised once, cached per page and locale. */
function normalisedStrings(page, locale) {
	const cacheKey = `${page}:${locale}`;
	let table = normalisedTables.get(cacheKey);
	if (!table) {
		table = reportableStrings(page, locale).map(({ key, forms }) => ({
			key,
			forms: forms.map(({ runs }) => {
				const normalRuns = normalise(runs.join(SLOT), locale).split(SLOT);
				return {
					display: normalRuns.join(ELLIPSIS),
					runs: normalRuns
				};
			})
		}));
		normalisedTables.set(cacheKey, table);
	}
	return table;
}
/** Every key whose forms the quote matches (spec 5); empty when it is `not-found`. */
function matchingKeys(quote, page, locale) {
	const needle = normalise(quote, locale);
	return normalisedStrings(page, locale).filter(({ forms }) => forms.some((form) => matchesForm(needle, form, locale))).map(({ key }) => key);
}
var MAX_BODY_BYTES = 65536;
var JSON_STATUS = {
	sent: 200,
	"not-found": 422,
	rejected: 400,
	failed: 503,
	"form-full": 429,
	"connection-full": 429
};
/** `_headers` does not apply to Function responses, so every answer sets its own (spec 6.1). */
var ALWAYS = {
	"Cache-Control": "no-store",
	"X-Content-Type-Options": "nosniff"
};
var FORM_TYPE = "application/x-www-form-urlencoded";
var HEALTH_QUERY = "SELECT 'reports' AS tbl, name FROM pragma_table_info('reports') UNION ALL SELECT 'report_counts' AS tbl, name FROM pragma_table_info('report_counts')";
var plain = (status, extra = {}) => new Response(null, {
	status,
	headers: {
		...ALWAYS,
		...extra
	}
});
var json = (body, status) => new Response(JSON.stringify(body), {
	status,
	headers: {
		...ALWAYS,
		"Content-Type": "application/json; charset=utf-8"
	}
});
var wantsJson = (request) => (request.headers.get("Accept") ?? "").includes("application/json");
/** Redirect mode's target is built from checked values only: nothing the visitor typed reaches a header. */
var outcome = (result, request, locale, page) => wantsJson(request) ? json({ outcome: result }, JSON_STATUS[result]) : plain(303, { Location: `${pagePath(page, locale)}#${reportIdStem(page, locale)}-${result}` });
/** Below U+0020 except TAB and LF, or U+007F–U+009F: nothing a browser form sends. */
var hasControlCharacter = (text) => [...text].some((ch) => {
	const point = ch.codePointAt(0);
	return point < 32 && point !== 9 && point !== 10 || point >= 127 && point <= 159;
});
var within = (text, min) => text.length >= min && text.length <= 1e3 && !hasControlCharacter(text);
/** A textarea's maxlength counts a line break as one unit; submission sends CRLF (spec 6.1). */
var field = (fields, name) => (fields.get(name) ?? "").replaceAll("\r\n", "\n");
/** Whether the limits can run here, or the kind of failure that stops them (#872 AC8, AC9). */
function limitsProblem(env, setting) {
	if (setting.kind === "invalid") return "limits-invalid";
	if (setting.kind === "on" && (env.REPORT_COUNTER_SECRET ?? "").length < 32) return "secret-missing";
	return null;
}
/**
* The body, or null once it passes `cap` bytes. A chunked body declares no
* Content-Length, so `arrayBuffer()` would hold all of it (up to the
* platform's 100 MB) before check 4 could refuse it.
*/
async function readCapped(request, cap) {
	const reader = request.body?.getReader();
	if (!reader) return /* @__PURE__ */ new Uint8Array(0);
	const chunks = [];
	let size = 0;
	for (let read = await reader.read(); !read.done; read = await reader.read()) {
		size += read.value.byteLength;
		if (size > cap) {
			await reader.cancel();
			return null;
		}
		chunks.push(read.value);
	}
	const body = new Uint8Array(size);
	let at = 0;
	for (const chunk of chunks) {
		body.set(chunk, at);
		at += chunk.byteLength;
	}
	return body;
}
async function handleReport(request, env, log = console.error, now = () => /* @__PURE__ */ new Date()) {
	if (request.method !== "POST") return plain(405, { Allow: "POST" });
	const origin = request.headers.get("Origin");
	if (origin === null || origin !== new URL(request.url).origin) return plain(403);
	if ((request.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase() !== FORM_TYPE) return plain(415);
	if (Number(request.headers.get("Content-Length") ?? 0) > 65536) return plain(413);
	const body = await readCapped(request, MAX_BODY_BYTES);
	if (body === null) return plain(413);
	const fields = new URLSearchParams(new TextDecoder().decode(body));
	const locale = fields.get("locale");
	const page = fields.get("page");
	if (!isLocale(locale) || !isBetaLocale(locale) || !isPageId(page)) return wantsJson(request) ? json({ outcome: "rejected" }, 400) : plain(400);
	if (field(fields, "website") !== "") return outcome("sent", request, locale, page);
	const quote = field(fields, "quote");
	const suggestion = field(fields, "suggestion");
	const note = field(fields, "note");
	if (!within(quote, 1) || normalise(quote, locale) === "" || !within(suggestion, 0) || !within(note, 0)) return outcome("rejected", request, locale, page);
	const keys = matchingKeys(quote, page, locale);
	if (keys.length === 0) return outcome("not-found", request, locale, page);
	if (!env.REPORTS) {
		log(`report failed: binding-missing`);
		return outcome("failed", request, locale, page);
	}
	const setting = limitsSetting(env, new URL(request.url).hostname);
	const problem = limitsProblem(env, setting);
	if (problem) {
		log(`report failed: ${problem}`);
		return outcome("failed", request, locale, page);
	}
	const at = now();
	const day = utcDay(at);
	let count = null;
	if (setting.kind === "on") {
		const connection = connectionOf(request.headers.get("CF-Connecting-IP"));
		if (!connection) {
			log(`report failed: address-missing`);
			return outcome("failed", request, locale, page);
		}
		count = {
			counter: await counterKey(env.REPORT_COUNTER_SECRET, day, connection),
			limits: setting.limits
		};
	}
	let stored;
	try {
		stored = await storeReport(env.REPORTS, [
			crypto.randomUUID(),
			at.toISOString(),
			locale,
			page,
			quote,
			JSON.stringify(keys),
			suggestion,
			note
		], day, count);
	} catch {
		log(`report failed: database`);
		return outcome("failed", request, locale, page);
	}
	return outcome(stored, request, locale, page);
}
var schemaMatches = (columns, expected = REPORT_COLUMNS) => columns.length === expected.length && expected.every((column) => columns.includes(column));
/** Proves the binding and the migration without writing a row, and returns no counts or content (spec 6.2). */
async function reportHealth(request, env, log = console.error) {
	if (request.method !== "GET") return plain(405, { Allow: "GET" });
	let ok = false;
	if (!env.REPORTS) {
		log(`report health: binding-missing`);
		return json({ ok }, 503);
	}
	const problem = limitsProblem(env, limitsSetting(env, new URL(request.url).hostname));
	if (problem) {
		log(`report health: ${problem}`);
		return json({ ok }, 503);
	}
	try {
		const { results } = await env.REPORTS.prepare(HEALTH_QUERY).all();
		const of = (table) => results.filter(({ tbl }) => tbl === table).map(({ name }) => name);
		const reports = schemaMatches(of("reports"));
		const counts = schemaMatches(of("report_counts"), COUNT_COLUMNS);
		if (!reports) log("report health: the reports table does not match the migration");
		if (!counts) log("report health: the report_counts table does not match the migration");
		ok = reports && counts;
	} catch {
		log(`report health: database`);
	}
	return json({ ok }, ok ? 200 : 503);
}
export { reportHealth as n, handleReport as t };
