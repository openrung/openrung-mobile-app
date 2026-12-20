// In-app copy of the license texts shown on the Open Source Licenses screen.
// Mirrors this repository's LICENSE (full GNU GPL-3.0 text) and
// THIRD_PARTY_NOTICES.md — keep the two in sync when either changes. Covers the
// GPL sing-box/libbox core plus the React Native layer (react-native,
// @maplibre/maplibre-react-native, @react-native-async-storage/async-storage,
// @noble/ed25519, @noble/hashes, react-native-bottom-tabs,
// react-native-safe-area-context, react-native-svg, @hot-updater/react-native —
// all MIT).

/** One bundled/linked third-party component shown on the licenses screen. */
export interface LicenseComponent {
  name: string;
  license: string;
  url: string;
}

/**
 * Components listed on the in-app licenses screen, mirroring the distributed
 * components in THIRD_PARTY_NOTICES.md (GPL core + the React Native layer).
 */
export const components: LicenseComponent[] = [
  { name: "sing-box (libbox)", license: "GPL-3.0-or-later", url: "https://github.com/SagerNet/sing-box" },
  { name: "OpenRung brokerapi", license: "GPL-3.0-or-later", url: "https://github.com/openrung/openrung/tree/main/brokerapi" },
  { name: "OpenRung wsscore", license: "GPL-3.0-or-later", url: "https://github.com/openrung/openrung/tree/main/wsscore" },
  { name: "OpenRung connectcore", license: "GPL-3.0-or-later", url: "https://github.com/openrung/openrung/tree/main/connectcore" },
  { name: "OpenRung punchcore", license: "GPL-3.0-or-later", url: "https://github.com/openrung/openrung/tree/main/punchcore" },
  { name: "Gorilla WebSocket", license: "BSD-2-Clause", url: "https://github.com/gorilla/websocket" },
  { name: "HashiCorp yamux", license: "MPL-2.0", url: "https://github.com/hashicorp/yamux/tree/v0.1.2" },
  { name: "gVisor", license: "Apache-2.0", url: "https://github.com/google/gvisor" },
  { name: "SagerNet quic-go fork", license: "MIT", url: "https://github.com/SagerNet/quic-go" },
  { name: "SagerNet Tailscale fork", license: "BSD-3-Clause", url: "https://github.com/SagerNet/tailscale" },
  { name: "SagerNet wireguard-go fork", license: "MIT", url: "https://github.com/SagerNet/wireguard-go" },
  { name: "utls", license: "BSD-3-Clause", url: "https://github.com/refraction-networking/utls" },
  { name: "MapLibre Native Android SDK", license: "BSD-2-Clause", url: "https://github.com/maplibre/maplibre-native" },
  { name: "AndroidX", license: "Apache-2.0", url: "https://developer.android.com/jetpack/androidx" },
  { name: "Kotlin standard library", license: "Apache-2.0", url: "https://github.com/JetBrains/kotlin" },
  { name: "kotlinx-coroutines", license: "Apache-2.0", url: "https://github.com/Kotlin/kotlinx.coroutines" },
  { name: "kotlinx-serialization", license: "Apache-2.0", url: "https://github.com/Kotlin/kotlinx.serialization" },
  { name: "golang.org/x/* + Go stdlib", license: "BSD-3-Clause", url: "https://github.com/golang/go" },
  { name: "Iran-sing-box-rules data (geosite-ir/geoip-ir)", license: "GPL-3.0", url: "https://github.com/Chocolate4U/Iran-sing-box-rules" },
  { name: "domain-list-community data (geosite-cn)", license: "MIT", url: "https://github.com/v2fly/domain-list-community" },
  { name: "MaxMind GeoLite2 data (geoip-cn)", license: "GeoLite2 (attribution)", url: "https://www.maxmind.com" },
  { name: "React Native", license: "MIT", url: "https://github.com/facebook/react-native" },
  { name: "@maplibre/maplibre-react-native", license: "MIT", url: "https://github.com/maplibre/maplibre-react-native" },
  { name: "@react-native-async-storage/async-storage", license: "MIT", url: "https://github.com/react-native-async-storage/async-storage" },
  { name: "@noble/ed25519", license: "MIT", url: "https://github.com/paulmillr/noble-ed25519" },
  { name: "@noble/hashes", license: "MIT", url: "https://github.com/paulmillr/noble-hashes" },
  { name: "react-native-bottom-tabs", license: "MIT", url: "https://github.com/callstack/react-native-bottom-tabs" },
  { name: "react-native-safe-area-context", license: "MIT", url: "https://github.com/AppAndFlow/react-native-safe-area-context" },
  { name: "@hot-updater/react-native", license: "MIT", url: "https://github.com/gronxb/hot-updater" },
  { name: "react-native-svg", license: "MIT", url: "https://github.com/software-mansion/react-native-svg" },
];

/** Verbatim github.com/hashicorp/yamux v0.1.2 LICENSE text. */
const YAMUX_MPL_2_0_TEXT = `Copyright (c) 2014 HashiCorp, Inc.

Mozilla Public License, version 2.0

1. Definitions

1.1. "Contributor"

     means each individual or legal entity that creates, contributes to the
     creation of, or owns Covered Software.

1.2. "Contributor Version"

     means the combination of the Contributions of others (if any) used by a
     Contributor and that particular Contributor's Contribution.

1.3. "Contribution"

     means Covered Software of a particular Contributor.

1.4. "Covered Software"

     means Source Code Form to which the initial Contributor has attached the
     notice in Exhibit A, the Executable Form of such Source Code Form, and
     Modifications of such Source Code Form, in each case including portions
     thereof.

1.5. "Incompatible With Secondary Licenses"
     means

     a. that the initial Contributor has attached the notice described in
        Exhibit B to the Covered Software; or

     b. that the Covered Software was made available under the terms of
        version 1.1 or earlier of the License, but not also under the terms of
        a Secondary License.

1.6. "Executable Form"

     means any form of the work other than Source Code Form.

1.7. "Larger Work"

     means a work that combines Covered Software with other material, in a
     separate file or files, that is not Covered Software.

1.8. "License"

     means this document.

1.9. "Licensable"

     means having the right to grant, to the maximum extent possible, whether
     at the time of the initial grant or subsequently, any and all of the
     rights conveyed by this License.

1.10. "Modifications"

     means any of the following:

     a. any file in Source Code Form that results from an addition to,
        deletion from, or modification of the contents of Covered Software; or

     b. any new file in Source Code Form that contains any Covered Software.

1.11. "Patent Claims" of a Contributor

      means any patent claim(s), including without limitation, method,
      process, and apparatus claims, in any patent Licensable by such
      Contributor that would be infringed, but for the grant of the License,
      by the making, using, selling, offering for sale, having made, import,
      or transfer of either its Contributions or its Contributor Version.

1.12. "Secondary License"

      means either the GNU General Public License, Version 2.0, the GNU Lesser
      General Public License, Version 2.1, the GNU Affero General Public
      License, Version 3.0, or any later versions of those licenses.

1.13. "Source Code Form"

      means the form of the work preferred for making modifications.

1.14. "You" (or "Your")

      means an individual or a legal entity exercising rights under this
      License. For legal entities, "You" includes any entity that controls, is
      controlled by, or is under common control with You. For purposes of this
      definition, "control" means (a) the power, direct or indirect, to cause
      the direction or management of such entity, whether by contract or
      otherwise, or (b) ownership of more than fifty percent (50%) of the
      outstanding shares or beneficial ownership of such entity.


2. License Grants and Conditions

2.1. Grants

     Each Contributor hereby grants You a world-wide, royalty-free,
     non-exclusive license:

     a. under intellectual property rights (other than patent or trademark)
        Licensable by such Contributor to use, reproduce, make available,
        modify, display, perform, distribute, and otherwise exploit its
        Contributions, either on an unmodified basis, with Modifications, or
        as part of a Larger Work; and

     b. under Patent Claims of such Contributor to make, use, sell, offer for
        sale, have made, import, and otherwise transfer either its
        Contributions or its Contributor Version.

2.2. Effective Date

     The licenses granted in Section 2.1 with respect to any Contribution
     become effective for each Contribution on the date the Contributor first
     distributes such Contribution.

2.3. Limitations on Grant Scope

     The licenses granted in this Section 2 are the only rights granted under
     this License. No additional rights or licenses will be implied from the
     distribution or licensing of Covered Software under this License.
     Notwithstanding Section 2.1(b) above, no patent license is granted by a
     Contributor:

     a. for any code that a Contributor has removed from Covered Software; or

     b. for infringements caused by: (i) Your and any other third party's
        modifications of Covered Software, or (ii) the combination of its
        Contributions with other software (except as part of its Contributor
        Version); or

     c. under Patent Claims infringed by Covered Software in the absence of
        its Contributions.

     This License does not grant any rights in the trademarks, service marks,
     or logos of any Contributor (except as may be necessary to comply with
     the notice requirements in Section 3.4).

2.4. Subsequent Licenses

     No Contributor makes additional grants as a result of Your choice to
     distribute the Covered Software under a subsequent version of this
     License (see Section 10.2) or under the terms of a Secondary License (if
     permitted under the terms of Section 3.3).

2.5. Representation

     Each Contributor represents that the Contributor believes its
     Contributions are its original creation(s) or it has sufficient rights to
     grant the rights to its Contributions conveyed by this License.

2.6. Fair Use

     This License is not intended to limit any rights You have under
     applicable copyright doctrines of fair use, fair dealing, or other
     equivalents.

2.7. Conditions

     Sections 3.1, 3.2, 3.3, and 3.4 are conditions of the licenses granted in
     Section 2.1.


3. Responsibilities

3.1. Distribution of Source Form

     All distribution of Covered Software in Source Code Form, including any
     Modifications that You create or to which You contribute, must be under
     the terms of this License. You must inform recipients that the Source
     Code Form of the Covered Software is governed by the terms of this
     License, and how they can obtain a copy of this License. You may not
     attempt to alter or restrict the recipients' rights in the Source Code
     Form.

3.2. Distribution of Executable Form

     If You distribute Covered Software in Executable Form then:

     a. such Covered Software must also be made available in Source Code Form,
        as described in Section 3.1, and You must inform recipients of the
        Executable Form how they can obtain a copy of such Source Code Form by
        reasonable means in a timely manner, at a charge no more than the cost
        of distribution to the recipient; and

     b. You may distribute such Executable Form under the terms of this
        License, or sublicense it under different terms, provided that the
        license for the Executable Form does not attempt to limit or alter the
        recipients' rights in the Source Code Form under this License.

3.3. Distribution of a Larger Work

     You may create and distribute a Larger Work under terms of Your choice,
     provided that You also comply with the requirements of this License for
     the Covered Software. If the Larger Work is a combination of Covered
     Software with a work governed by one or more Secondary Licenses, and the
     Covered Software is not Incompatible With Secondary Licenses, this
     License permits You to additionally distribute such Covered Software
     under the terms of such Secondary License(s), so that the recipient of
     the Larger Work may, at their option, further distribute the Covered
     Software under the terms of either this License or such Secondary
     License(s).

3.4. Notices

     You may not remove or alter the substance of any license notices
     (including copyright notices, patent notices, disclaimers of warranty, or
     limitations of liability) contained within the Source Code Form of the
     Covered Software, except that You may alter any license notices to the
     extent required to remedy known factual inaccuracies.

3.5. Application of Additional Terms

     You may choose to offer, and to charge a fee for, warranty, support,
     indemnity or liability obligations to one or more recipients of Covered
     Software. However, You may do so only on Your own behalf, and not on
     behalf of any Contributor. You must make it absolutely clear that any
     such warranty, support, indemnity, or liability obligation is offered by
     You alone, and You hereby agree to indemnify every Contributor for any
     liability incurred by such Contributor as a result of warranty, support,
     indemnity or liability terms You offer. You may include additional
     disclaimers of warranty and limitations of liability specific to any
     jurisdiction.

4. Inability to Comply Due to Statute or Regulation

   If it is impossible for You to comply with any of the terms of this License
   with respect to some or all of the Covered Software due to statute,
   judicial order, or regulation then You must: (a) comply with the terms of
   this License to the maximum extent possible; and (b) describe the
   limitations and the code they affect. Such description must be placed in a
   text file included with all distributions of the Covered Software under
   this License. Except to the extent prohibited by statute or regulation,
   such description must be sufficiently detailed for a recipient of ordinary
   skill to be able to understand it.

5. Termination

5.1. The rights granted under this License will terminate automatically if You
     fail to comply with any of its terms. However, if You become compliant,
     then the rights granted under this License from a particular Contributor
     are reinstated (a) provisionally, unless and until such Contributor
     explicitly and finally terminates Your grants, and (b) on an ongoing
     basis, if such Contributor fails to notify You of the non-compliance by
     some reasonable means prior to 60 days after You have come back into
     compliance. Moreover, Your grants from a particular Contributor are
     reinstated on an ongoing basis if such Contributor notifies You of the
     non-compliance by some reasonable means, this is the first time You have
     received notice of non-compliance with this License from such
     Contributor, and You become compliant prior to 30 days after Your receipt
     of the notice.

5.2. If You initiate litigation against any entity by asserting a patent
     infringement claim (excluding declaratory judgment actions,
     counter-claims, and cross-claims) alleging that a Contributor Version
     directly or indirectly infringes any patent, then the rights granted to
     You by any and all Contributors for the Covered Software under Section
     2.1 of this License shall terminate.

5.3. In the event of termination under Sections 5.1 or 5.2 above, all end user
     license agreements (excluding distributors and resellers) which have been
     validly granted by You or Your distributors under this License prior to
     termination shall survive termination.

6. Disclaimer of Warranty

   Covered Software is provided under this License on an "as is" basis,
   without warranty of any kind, either expressed, implied, or statutory,
   including, without limitation, warranties that the Covered Software is free
   of defects, merchantable, fit for a particular purpose or non-infringing.
   The entire risk as to the quality and performance of the Covered Software
   is with You. Should any Covered Software prove defective in any respect,
   You (not any Contributor) assume the cost of any necessary servicing,
   repair, or correction. This disclaimer of warranty constitutes an essential
   part of this License. No use of  any Covered Software is authorized under
   this License except under this disclaimer.

7. Limitation of Liability

   Under no circumstances and under no legal theory, whether tort (including
   negligence), contract, or otherwise, shall any Contributor, or anyone who
   distributes Covered Software as permitted above, be liable to You for any
   direct, indirect, special, incidental, or consequential damages of any
   character including, without limitation, damages for lost profits, loss of
   goodwill, work stoppage, computer failure or malfunction, or any and all
   other commercial damages or losses, even if such party shall have been
   informed of the possibility of such damages. This limitation of liability
   shall not apply to liability for death or personal injury resulting from
   such party's negligence to the extent applicable law prohibits such
   limitation. Some jurisdictions do not allow the exclusion or limitation of
   incidental or consequential damages, so this exclusion and limitation may
   not apply to You.

8. Litigation

   Any litigation relating to this License may be brought only in the courts
   of a jurisdiction where the defendant maintains its principal place of
   business and such litigation shall be governed by laws of that
   jurisdiction, without reference to its conflict-of-law provisions. Nothing
   in this Section shall prevent a party's ability to bring cross-claims or
   counter-claims.

9. Miscellaneous

   This License represents the complete agreement concerning the subject
   matter hereof. If any provision of this License is held to be
   unenforceable, such provision shall be reformed only to the extent
   necessary to make it enforceable. Any law or regulation which provides that
   the language of a contract shall be construed against the drafter shall not
   be used to construe this License against a Contributor.


10. Versions of the License

10.1. New Versions

      Mozilla Foundation is the license steward. Except as provided in Section
      10.3, no one other than the license steward has the right to modify or
      publish new versions of this License. Each version will be given a
      distinguishing version number.

10.2. Effect of New Versions

      You may distribute the Covered Software under the terms of the version
      of the License under which You originally received the Covered Software,
      or under the terms of any subsequent version published by the license
      steward.

10.3. Modified Versions

      If you create software not governed by this License, and you want to
      create a new license for such software, you may create and use a
      modified version of this License if you rename the license and remove
      any references to the name of the license steward (except to note that
      such modified license differs from this License).

10.4. Distributing Source Code Form that is Incompatible With Secondary
      Licenses If You choose to distribute Source Code Form that is
      Incompatible With Secondary Licenses under the terms of this version of
      the License, the notice described in Exhibit B of this License must be
      attached.

Exhibit A - Source Code Form License Notice

      This Source Code Form is subject to the
      terms of the Mozilla Public License, v.
      2.0. If a copy of the MPL was not
      distributed with this file, You can
      obtain one at
      http://mozilla.org/MPL/2.0/.

If it is not possible or desirable to put the notice in a particular file,
then You may include the notice in a location (such as a LICENSE file in a
relevant directory) where a recipient would be likely to look for such a
notice.

You may add additional accurate notices of copyright ownership.

Exhibit B - "Incompatible With Secondary Licenses" Notice

      This Source Code Form is "Incompatible
      With Secondary Licenses", as defined by
      the Mozilla Public License, v. 2.0.
`;

/** The complete GNU GPL-3.0 text (bundled as LICENSE; the app as a whole is GPL-3.0-or-later). */
export const GPL_TEXT = `                    GNU GENERAL PUBLIC LICENSE
                       Version 3, 29 June 2007

 Copyright (C) 2007 Free Software Foundation, Inc. <https://fsf.org/>
 Everyone is permitted to copy and distribute verbatim copies
 of this license document, but changing it is not allowed.

                            Preamble

  The GNU General Public License is a free, copyleft license for
software and other kinds of works.

  The licenses for most software and other practical works are designed
to take away your freedom to share and change the works.  By contrast,
the GNU General Public License is intended to guarantee your freedom to
share and change all versions of a program--to make sure it remains free
software for all its users.  We, the Free Software Foundation, use the
GNU General Public License for most of our software; it applies also to
any other work released this way by its authors.  You can apply it to
your programs, too.

  When we speak of free software, we are referring to freedom, not
price.  Our General Public Licenses are designed to make sure that you
have the freedom to distribute copies of free software (and charge for
them if you wish), that you receive source code or can get it if you
want it, that you can change the software or use pieces of it in new
free programs, and that you know you can do these things.

  To protect your rights, we need to prevent others from denying you
these rights or asking you to surrender the rights.  Therefore, you have
certain responsibilities if you distribute copies of the software, or if
you modify it: responsibilities to respect the freedom of others.

  For example, if you distribute copies of such a program, whether
gratis or for a fee, you must pass on to the recipients the same
freedoms that you received.  You must make sure that they, too, receive
or can get the source code.  And you must show them these terms so they
know their rights.

  Developers that use the GNU GPL protect your rights with two steps:
(1) assert copyright on the software, and (2) offer you this License
giving you legal permission to copy, distribute and/or modify it.

  For the developers' and authors' protection, the GPL clearly explains
that there is no warranty for this free software.  For both users' and
authors' sake, the GPL requires that modified versions be marked as
changed, so that their problems will not be attributed erroneously to
authors of previous versions.

  Some devices are designed to deny users access to install or run
modified versions of the software inside them, although the manufacturer
can do so.  This is fundamentally incompatible with the aim of
protecting users' freedom to change the software.  The systematic
pattern of such abuse occurs in the area of products for individuals to
use, which is precisely where it is most unacceptable.  Therefore, we
have designed this version of the GPL to prohibit the practice for those
products.  If such problems arise substantially in other domains, we
stand ready to extend this provision to those domains in future versions
of the GPL, as needed to protect the freedom of users.

  Finally, every program is threatened constantly by software patents.
States should not allow patents to restrict development and use of
software on general-purpose computers, but in those that do, we wish to
avoid the special danger that patents applied to a free program could
make it effectively proprietary.  To prevent this, the GPL assures that
patents cannot be used to render the program non-free.

  The precise terms and conditions for copying, distribution and
modification follow.

                       TERMS AND CONDITIONS

  0. Definitions.

  "This License" refers to version 3 of the GNU General Public License.

  "Copyright" also means copyright-like laws that apply to other kinds of
works, such as semiconductor masks.

  "The Program" refers to any copyrightable work licensed under this
License.  Each licensee is addressed as "you".  "Licensees" and
"recipients" may be individuals or organizations.

  To "modify" a work means to copy from or adapt all or part of the work
in a fashion requiring copyright permission, other than the making of an
exact copy.  The resulting work is called a "modified version" of the
earlier work or a work "based on" the earlier work.

  A "covered work" means either the unmodified Program or a work based
on the Program.

  To "propagate" a work means to do anything with it that, without
permission, would make you directly or secondarily liable for
infringement under applicable copyright law, except executing it on a
computer or modifying a private copy.  Propagation includes copying,
distribution (with or without modification), making available to the
public, and in some countries other activities as well.

  To "convey" a work means any kind of propagation that enables other
parties to make or receive copies.  Mere interaction with a user through
a computer network, with no transfer of a copy, is not conveying.

  An interactive user interface displays "Appropriate Legal Notices"
to the extent that it includes a convenient and prominently visible
feature that (1) displays an appropriate copyright notice, and (2)
tells the user that there is no warranty for the work (except to the
extent that warranties are provided), that licensees may convey the
work under this License, and how to view a copy of this License.  If
the interface presents a list of user commands or options, such as a
menu, a prominent item in the list meets this criterion.

  1. Source Code.

  The "source code" for a work means the preferred form of the work
for making modifications to it.  "Object code" means any non-source
form of a work.

  A "Standard Interface" means an interface that either is an official
standard defined by a recognized standards body, or, in the case of
interfaces specified for a particular programming language, one that
is widely used among developers working in that language.

  The "System Libraries" of an executable work include anything, other
than the work as a whole, that (a) is included in the normal form of
packaging a Major Component, but which is not part of that Major
Component, and (b) serves only to enable use of the work with that
Major Component, or to implement a Standard Interface for which an
implementation is available to the public in source code form.  A
"Major Component", in this context, means a major essential component
(kernel, window system, and so on) of the specific operating system
(if any) on which the executable work runs, or a compiler used to
produce the work, or an object code interpreter used to run it.

  The "Corresponding Source" for a work in object code form means all
the source code needed to generate, install, and (for an executable
work) run the object code and to modify the work, including scripts to
control those activities.  However, it does not include the work's
System Libraries, or general-purpose tools or generally available free
programs which are used unmodified in performing those activities but
which are not part of the work.  For example, Corresponding Source
includes interface definition files associated with source files for
the work, and the source code for shared libraries and dynamically
linked subprograms that the work is specifically designed to require,
such as by intimate data communication or control flow between those
subprograms and other parts of the work.

  The Corresponding Source need not include anything that users
can regenerate automatically from other parts of the Corresponding
Source.

  The Corresponding Source for a work in source code form is that
same work.

  2. Basic Permissions.

  All rights granted under this License are granted for the term of
copyright on the Program, and are irrevocable provided the stated
conditions are met.  This License explicitly affirms your unlimited
permission to run the unmodified Program.  The output from running a
covered work is covered by this License only if the output, given its
content, constitutes a covered work.  This License acknowledges your
rights of fair use or other equivalent, as provided by copyright law.

  You may make, run and propagate covered works that you do not
convey, without conditions so long as your license otherwise remains
in force.  You may convey covered works to others for the sole purpose
of having them make modifications exclusively for you, or provide you
with facilities for running those works, provided that you comply with
the terms of this License in conveying all material for which you do
not control copyright.  Those thus making or running the covered works
for you must do so exclusively on your behalf, under your direction
and control, on terms that prohibit them from making any copies of
your copyrighted material outside their relationship with you.

  Conveying under any other circumstances is permitted solely under
the conditions stated below.  Sublicensing is not allowed; section 10
makes it unnecessary.

  3. Protecting Users' Legal Rights From Anti-Circumvention Law.

  No covered work shall be deemed part of an effective technological
measure under any applicable law fulfilling obligations under article
11 of the WIPO copyright treaty adopted on 20 December 1996, or
similar laws prohibiting or restricting circumvention of such
measures.

  When you convey a covered work, you waive any legal power to forbid
circumvention of technological measures to the extent such circumvention
is effected by exercising rights under this License with respect to
the covered work, and you disclaim any intention to limit operation or
modification of the work as a means of enforcing, against the work's
users, your or third parties' legal rights to forbid circumvention of
technological measures.

  4. Conveying Verbatim Copies.

  You may convey verbatim copies of the Program's source code as you
receive it, in any medium, provided that you conspicuously and
appropriately publish on each copy an appropriate copyright notice;
keep intact all notices stating that this License and any
non-permissive terms added in accord with section 7 apply to the code;
keep intact all notices of the absence of any warranty; and give all
recipients a copy of this License along with the Program.

  You may charge any price or no price for each copy that you convey,
and you may offer support or warranty protection for a fee.

  5. Conveying Modified Source Versions.

  You may convey a work based on the Program, or the modifications to
produce it from the Program, in the form of source code under the
terms of section 4, provided that you also meet all of these conditions:

    a) The work must carry prominent notices stating that you modified
    it, and giving a relevant date.

    b) The work must carry prominent notices stating that it is
    released under this License and any conditions added under section
    7.  This requirement modifies the requirement in section 4 to
    "keep intact all notices".

    c) You must license the entire work, as a whole, under this
    License to anyone who comes into possession of a copy.  This
    License will therefore apply, along with any applicable section 7
    additional terms, to the whole of the work, and all its parts,
    regardless of how they are packaged.  This License gives no
    permission to license the work in any other way, but it does not
    invalidate such permission if you have separately received it.

    d) If the work has interactive user interfaces, each must display
    Appropriate Legal Notices; however, if the Program has interactive
    interfaces that do not display Appropriate Legal Notices, your
    work need not make them do so.

  A compilation of a covered work with other separate and independent
works, which are not by their nature extensions of the covered work,
and which are not combined with it such as to form a larger program,
in or on a volume of a storage or distribution medium, is called an
"aggregate" if the compilation and its resulting copyright are not
used to limit the access or legal rights of the compilation's users
beyond what the individual works permit.  Inclusion of a covered work
in an aggregate does not cause this License to apply to the other
parts of the aggregate.

  6. Conveying Non-Source Forms.

  You may convey a covered work in object code form under the terms
of sections 4 and 5, provided that you also convey the
machine-readable Corresponding Source under the terms of this License,
in one of these ways:

    a) Convey the object code in, or embodied in, a physical product
    (including a physical distribution medium), accompanied by the
    Corresponding Source fixed on a durable physical medium
    customarily used for software interchange.

    b) Convey the object code in, or embodied in, a physical product
    (including a physical distribution medium), accompanied by a
    written offer, valid for at least three years and valid for as
    long as you offer spare parts or customer support for that product
    model, to give anyone who possesses the object code either (1) a
    copy of the Corresponding Source for all the software in the
    product that is covered by this License, on a durable physical
    medium customarily used for software interchange, for a price no
    more than your reasonable cost of physically performing this
    conveying of source, or (2) access to copy the
    Corresponding Source from a network server at no charge.

    c) Convey individual copies of the object code with a copy of the
    written offer to provide the Corresponding Source.  This
    alternative is allowed only occasionally and noncommercially, and
    only if you received the object code with such an offer, in accord
    with subsection 6b.

    d) Convey the object code by offering access from a designated
    place (gratis or for a charge), and offer equivalent access to the
    Corresponding Source in the same way through the same place at no
    further charge.  You need not require recipients to copy the
    Corresponding Source along with the object code.  If the place to
    copy the object code is a network server, the Corresponding Source
    may be on a different server (operated by you or a third party)
    that supports equivalent copying facilities, provided you maintain
    clear directions next to the object code saying where to find the
    Corresponding Source.  Regardless of what server hosts the
    Corresponding Source, you remain obligated to ensure that it is
    available for as long as needed to satisfy these requirements.

    e) Convey the object code using peer-to-peer transmission, provided
    you inform other peers where the object code and Corresponding
    Source of the work are being offered to the general public at no
    charge under subsection 6d.

  A separable portion of the object code, whose source code is excluded
from the Corresponding Source as a System Library, need not be
included in conveying the object code work.

  A "User Product" is either (1) a "consumer product", which means any
tangible personal property which is normally used for personal, family,
or household purposes, or (2) anything designed or sold for incorporation
into a dwelling.  In determining whether a product is a consumer product,
doubtful cases shall be resolved in favor of coverage.  For a particular
product received by a particular user, "normally used" refers to a
typical or common use of that class of product, regardless of the status
of the particular user or of the way in which the particular user
actually uses, or expects or is expected to use, the product.  A product
is a consumer product regardless of whether the product has substantial
commercial, industrial or non-consumer uses, unless such uses represent
the only significant mode of use of the product.

  "Installation Information" for a User Product means any methods,
procedures, authorization keys, or other information required to install
and execute modified versions of a covered work in that User Product from
a modified version of its Corresponding Source.  The information must
suffice to ensure that the continued functioning of the modified object
code is in no case prevented or interfered with solely because
modification has been made.

  If you convey an object code work under this section in, or with, or
specifically for use in, a User Product, and the conveying occurs as
part of a transaction in which the right of possession and use of the
User Product is transferred to the recipient in perpetuity or for a
fixed term (regardless of how the transaction is characterized), the
Corresponding Source conveyed under this section must be accompanied
by the Installation Information.  But this requirement does not apply
if neither you nor any third party retains the ability to install
modified object code on the User Product (for example, the work has
been installed in ROM).

  The requirement to provide Installation Information does not include a
requirement to continue to provide support service, warranty, or updates
for a work that has been modified or installed by the recipient, or for
the User Product in which it has been modified or installed.  Access to a
network may be denied when the modification itself materially and
adversely affects the operation of the network or violates the rules and
protocols for communication across the network.

  Corresponding Source conveyed, and Installation Information provided,
in accord with this section must be in a format that is publicly
documented (and with an implementation available to the public in
source code form), and must require no special password or key for
unpacking, reading or copying.

  7. Additional Terms.

  "Additional permissions" are terms that supplement the terms of this
License by making exceptions from one or more of its conditions.
Additional permissions that are applicable to the entire Program shall
be treated as though they were included in this License, to the extent
that they are valid under applicable law.  If additional permissions
apply only to part of the Program, that part may be used separately
under those permissions, but the entire Program remains governed by
this License without regard to the additional permissions.

  When you convey a copy of a covered work, you may at your option
remove any additional permissions from that copy, or from any part of
it.  (Additional permissions may be written to require their own
removal in certain cases when you modify the work.)  You may place
additional permissions on material, added by you to a covered work,
for which you have or can give appropriate copyright permission.

  Notwithstanding any other provision of this License, for material you
add to a covered work, you may (if authorized by the copyright holders of
that material) supplement the terms of this License with terms:

    a) Disclaiming warranty or limiting liability differently from the
    terms of sections 15 and 16 of this License; or

    b) Requiring preservation of specified reasonable legal notices or
    author attributions in that material or in the Appropriate Legal
    Notices displayed by works containing it; or

    c) Prohibiting misrepresentation of the origin of that material, or
    requiring that modified versions of such material be marked in
    reasonable ways as different from the original version; or

    d) Limiting the use for publicity purposes of names of licensors or
    authors of the material; or

    e) Declining to grant rights under trademark law for use of some
    trade names, trademarks, or service marks; or

    f) Requiring indemnification of licensors and authors of that
    material by anyone who conveys the material (or modified versions of
    it) with contractual assumptions of liability to the recipient, for
    any liability that these contractual assumptions directly impose on
    those licensors and authors.

  All other non-permissive additional terms are considered "further
restrictions" within the meaning of section 10.  If the Program as you
received it, or any part of it, contains a notice stating that it is
governed by this License along with a term that is a further
restriction, you may remove that term.  If a license document contains
a further restriction but permits relicensing or conveying under this
License, you may add to a covered work material governed by the terms
of that license document, provided that the further restriction does
not survive such relicensing or conveying.

  If you add terms to a covered work in accord with this section, you
must place, in the relevant source files, a statement of the
additional terms that apply to those files, or a notice indicating
where to find the applicable terms.

  Additional terms, permissive or non-permissive, may be stated in the
form of a separately written license, or stated as exceptions;
the above requirements apply either way.

  8. Termination.

  You may not propagate or modify a covered work except as expressly
provided under this License.  Any attempt otherwise to propagate or
modify it is void, and will automatically terminate your rights under
this License (including any patent licenses granted under the third
paragraph of section 11).

  However, if you cease all violation of this License, then your
license from a particular copyright holder is reinstated (a)
provisionally, unless and until the copyright holder explicitly and
finally terminates your license, and (b) permanently, if the copyright
holder fails to notify you of the violation by some reasonable means
prior to 60 days after the cessation.

  Moreover, your license from a particular copyright holder is
reinstated permanently if the copyright holder notifies you of the
violation by some reasonable means, this is the first time you have
received notice of violation of this License (for any work) from that
copyright holder, and you cure the violation prior to 30 days after
your receipt of the notice.

  Termination of your rights under this section does not terminate the
licenses of parties who have received copies or rights from you under
this License.  If your rights have been terminated and not permanently
reinstated, you do not qualify to receive new licenses for the same
material under section 10.

  9. Acceptance Not Required for Having Copies.

  You are not required to accept this License in order to receive or
run a copy of the Program.  Ancillary propagation of a covered work
occurring solely as a consequence of using peer-to-peer transmission
to receive a copy likewise does not require acceptance.  However,
nothing other than this License grants you permission to propagate or
modify any covered work.  These actions infringe copyright if you do
not accept this License.  Therefore, by modifying or propagating a
covered work, you indicate your acceptance of this License to do so.

  10. Automatic Licensing of Downstream Recipients.

  Each time you convey a covered work, the recipient automatically
receives a license from the original licensors, to run, modify and
propagate that work, subject to this License.  You are not responsible
for enforcing compliance by third parties with this License.

  An "entity transaction" is a transaction transferring control of an
organization, or substantially all assets of one, or subdividing an
organization, or merging organizations.  If propagation of a covered
work results from an entity transaction, each party to that
transaction who receives a copy of the work also receives whatever
licenses to the work the party's predecessor in interest had or could
give under the previous paragraph, plus a right to possession of the
Corresponding Source of the work from the predecessor in interest, if
the predecessor has it or can get it with reasonable efforts.

  You may not impose any further restrictions on the exercise of the
rights granted or affirmed under this License.  For example, you may
not impose a license fee, royalty, or other charge for exercise of
rights granted under this License, and you may not initiate litigation
(including a cross-claim or counterclaim in a lawsuit) alleging that
any patent claim is infringed by making, using, selling, offering for
sale, or importing the Program or any portion of it.

  11. Patents.

  A "contributor" is a copyright holder who authorizes use under this
License of the Program or a work on which the Program is based.  The
work thus licensed is called the contributor's "contributor version".

  A contributor's "essential patent claims" are all patent claims
owned or controlled by the contributor, whether already acquired or
hereafter acquired, that would be infringed by some manner, permitted
by this License, of making, using, or selling its contributor version,
but do not include claims that would be infringed only as a
consequence of further modification of the contributor version.  For
purposes of this definition, "control" includes the right to grant
patent sublicenses in a manner consistent with the requirements of
this License.

  Each contributor grants you a non-exclusive, worldwide, royalty-free
patent license under the contributor's essential patent claims, to
make, use, sell, offer for sale, import and otherwise run, modify and
propagate the contents of its contributor version.

  In the following three paragraphs, a "patent license" is any express
agreement or commitment, however denominated, not to enforce a patent
(such as an express permission to practice a patent or covenant not to
sue for patent infringement).  To "grant" such a patent license to a
party means to make such an agreement or commitment not to enforce a
patent against the party.

  If you convey a covered work, knowingly relying on a patent license,
and the Corresponding Source of the work is not available for anyone
to copy, free of charge and under the terms of this License, through a
publicly available network server or other readily accessible means,
then you must either (1) cause the Corresponding Source to be so
available, or (2) arrange to deprive yourself of the benefit of the
patent license for this particular work, or (3) arrange, in a manner
consistent with the requirements of this License, to extend the patent
license to downstream recipients.  "Knowingly relying" means you have
actual knowledge that, but for the patent license, your conveying the
covered work in a country, or your recipient's use of the covered work
in a country, would infringe one or more identifiable patents in that
country that you have reason to believe are valid.

  If, pursuant to or in connection with a single transaction or
arrangement, you convey, or propagate by procuring conveyance of, a
covered work, and grant a patent license to some of the parties
receiving the covered work authorizing them to use, propagate, modify
or convey a specific copy of the covered work, then the patent license
you grant is automatically extended to all recipients of the covered
work and works based on it.

  A patent license is "discriminatory" if it does not include within
the scope of its coverage, prohibits the exercise of, or is
conditioned on the non-exercise of one or more of the rights that are
specifically granted under this License.  You may not convey a covered
work if you are a party to an arrangement with a third party that is
in the business of distributing software, under which you make payment
to the third party based on the extent of your activity of conveying
the work, and under which the third party grants, to any of the
parties who would receive the covered work from you, a discriminatory
patent license (a) in connection with copies of the covered work
conveyed by you (or copies made from those copies), or (b) primarily
for and in connection with specific products or compilations that
contain the covered work, unless you entered into that arrangement,
or that patent license was granted, prior to 28 March 2007.

  Nothing in this License shall be construed as excluding or limiting
any implied license or other defenses to infringement that may
otherwise be available to you under applicable patent law.

  12. No Surrender of Others' Freedom.

  If conditions are imposed on you (whether by court order, agreement or
otherwise) that contradict the conditions of this License, they do not
excuse you from the conditions of this License.  If you cannot convey a
covered work so as to satisfy simultaneously your obligations under this
License and any other pertinent obligations, then as a consequence you may
not convey it at all.  For example, if you agree to terms that obligate you
to collect a royalty for further conveying from those to whom you convey
the Program, the only way you could satisfy both those terms and this
License would be to refrain entirely from conveying the Program.

  13. Use with the GNU Affero General Public License.

  Notwithstanding any other provision of this License, you have
permission to link or combine any covered work with a work licensed
under version 3 of the GNU Affero General Public License into a single
combined work, and to convey the resulting work.  The terms of this
License will continue to apply to the part which is the covered work,
but the special requirements of the GNU Affero General Public License,
section 13, concerning interaction through a network will apply to the
combination as such.

  14. Revised Versions of this License.

  The Free Software Foundation may publish revised and/or new versions of
the GNU General Public License from time to time.  Such new versions will
be similar in spirit to the present version, but may differ in detail to
address new problems or concerns.

  Each version is given a distinguishing version number.  If the
Program specifies that a certain numbered version of the GNU General
Public License "or any later version" applies to it, you have the
option of following the terms and conditions either of that numbered
version or of any later version published by the Free Software
Foundation.  If the Program does not specify a version number of the
GNU General Public License, you may choose any version ever published
by the Free Software Foundation.

  If the Program specifies that a proxy can decide which future
versions of the GNU General Public License can be used, that proxy's
public statement of acceptance of a version permanently authorizes you
to choose that version for the Program.

  Later license versions may give you additional or different
permissions.  However, no additional obligations are imposed on any
author or copyright holder as a result of your choosing to follow a
later version.

  15. Disclaimer of Warranty.

  THERE IS NO WARRANTY FOR THE PROGRAM, TO THE EXTENT PERMITTED BY
APPLICABLE LAW.  EXCEPT WHEN OTHERWISE STATED IN WRITING THE COPYRIGHT
HOLDERS AND/OR OTHER PARTIES PROVIDE THE PROGRAM "AS IS" WITHOUT WARRANTY
OF ANY KIND, EITHER EXPRESSED OR IMPLIED, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE.  THE ENTIRE RISK AS TO THE QUALITY AND PERFORMANCE OF THE PROGRAM
IS WITH YOU.  SHOULD THE PROGRAM PROVE DEFECTIVE, YOU ASSUME THE COST OF
ALL NECESSARY SERVICING, REPAIR OR CORRECTION.

  16. Limitation of Liability.

  IN NO EVENT UNLESS REQUIRED BY APPLICABLE LAW OR AGREED TO IN WRITING
WILL ANY COPYRIGHT HOLDER, OR ANY OTHER PARTY WHO MODIFIES AND/OR CONVEYS
THE PROGRAM AS PERMITTED ABOVE, BE LIABLE TO YOU FOR DAMAGES, INCLUDING ANY
GENERAL, SPECIAL, INCIDENTAL OR CONSEQUENTIAL DAMAGES ARISING OUT OF THE
USE OR INABILITY TO USE THE PROGRAM (INCLUDING BUT NOT LIMITED TO LOSS OF
DATA OR DATA BEING RENDERED INACCURATE OR LOSSES SUSTAINED BY YOU OR THIRD
PARTIES OR A FAILURE OF THE PROGRAM TO OPERATE WITH ANY OTHER PROGRAMS),
EVEN IF SUCH HOLDER OR OTHER PARTY HAS BEEN ADVISED OF THE POSSIBILITY OF
SUCH DAMAGES.

  17. Interpretation of Sections 15 and 16.

  If the disclaimer of warranty and limitation of liability provided
above cannot be given local legal effect according to their terms,
reviewing courts shall apply local law that most closely approximates
an absolute waiver of all civil liability in connection with the
Program, unless a warranty or assumption of liability accompanies a
copy of the Program in return for a fee.

                     END OF TERMS AND CONDITIONS

            How to Apply These Terms to Your New Programs

  If you develop a new program, and you want it to be of the greatest
possible use to the public, the best way to achieve this is to make it
free software which everyone can redistribute and change under these terms.

  To do so, attach the following notices to the program.  It is safest
to attach them to the start of each source file to most effectively
state the exclusion of warranty; and each file should have at least
the "copyright" line and a pointer to where the full notice is found.

    <one line to give the program's name and a brief idea of what it does.>
    Copyright (C) <year>  <name of author>

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with this program.  If not, see <https://www.gnu.org/licenses/>.

Also add information on how to contact you by electronic and paper mail.

  If the program does terminal interaction, make it output a short
notice like this when it starts in an interactive mode:

    <program>  Copyright (C) <year>  <name of author>
    This program comes with ABSOLUTELY NO WARRANTY; for details type \`show w'.
    This is free software, and you are welcome to redistribute it
    under certain conditions; type \`show c' for details.

The hypothetical commands \`show w' and \`show c' should show the appropriate
parts of the General Public License.  Of course, your program's commands
might be different; for a GUI interface, you would use an "about box".

  You should also get your employer (if you work as a programmer) or school,
if any, to sign a "copyright disclaimer" for the program, if necessary.
For more information on this, and how to apply and follow the GNU GPL, see
<https://www.gnu.org/licenses/>.

  The GNU General Public License does not permit incorporating your program
into proprietary programs.  If your program is a subroutine library, you
may consider it more useful to permit linking proprietary applications with
the library.  If this is what you want to do, use the GNU Lesser General
Public License instead of this License.  But first, please read
<https://www.gnu.org/licenses/why-not-lgpl.html>.
`;

/** Third-party notices (THIRD_PARTY_NOTICES.md), rendered on the full-license-text screen. */
export const THIRD_PARTY_TEXT = `# Third-Party Notices

The OpenRung mobile app is distributed with, links against, or bundles the
third-party components listed below. This file reproduces the copyright notices
and license information those components require us to carry when we distribute
the apps.

It is the single source of truth for attribution. The Android and iOS apps
render these notices in the in-app "Open Source Licenses" screen
(\`src/licenses/notices.ts\` is generated from this file plus \`LICENSE\`).

This repository ships only the two mobile apps (Android APK, iOS app +
PacketTunnel extension). Server-side components (broker, relay, relay hub)
live in the production OpenRung repository and carry their own notices there.

> Maintenance: when a dependency that ships to users is added, removed, or
> upgraded, update this file. The sing-box / Libbox transitive set (below)
> should be captured from the **exact sing-box commit** the release was built
> against — see "Corresponding source," below.

---

## 1. Strong copyleft (GPL) — controls both apps

### sing-box (libbox) — GPL-3.0-or-later

- **Component:** \`github.com/SagerNet/sing-box\` (the \`libbox\` mobile library:
  \`android/app/libs/libbox.aar\`, \`ios/ThirdParty/Libbox.xcframework\`)
- **License:** GNU General Public License v3.0 or later (**GPL-3.0-or-later**),
  with an additional permitted term.
- **Upstream:** https://github.com/SagerNet/sing-box
- **License text:** https://github.com/SagerNet/sing-box/blob/main/LICENSE
  (the full GPL-3.0 text is also bundled in this repository as \`LICENSE\`).
- **Additional term (GPL-3.0 §7, must be preserved):**
  *"In addition, no derivative work may use the name or imply association with
  this application without prior consent."*

sing-box is **statically linked** into the OpenRung Android APK and iOS app.
Under GPL-3.0 §5, the resulting combined work — including OpenRung's own
first-party code in those apps — is licensed to recipients under
**GPL-3.0-or-later**. This app as a whole is licensed under
GPL-3.0-or-later (see \`LICENSE\`), same as the production OpenRung project.

**Modified source:** the apps link a modified sing-box. The release build
applies the patches in \`scripts/singbox-patches/\` to the pinned commit
(currently: the Reality client keeps the uTLS fingerprint's full key-share
list, plus a regression test). These modifications are licensed under
GPL-3.0-or-later and carry the same additional term.

OpenRung is **not affiliated with or endorsed by** sing-box or SagerNet; the
sing-box name is used only descriptively.

### OpenRung brokerapi — GPL-3.0-or-later

- **Component:** \`github.com/openrung/openrung/brokerapi\` at the exact version
  pinned in \`android/punchbridge/go.mod\` (linked into both Libbox artifacts).
- **License:** GNU General Public License v3.0 or later.
- **Upstream/source:** https://github.com/openrung/openrung/tree/main/brokerapi

This is first-party shared broker transport code rather than a third-party
project, but its tagged source is a separate native release input. The complete
GPL-3.0 text is bundled as \`LICENSE\`. The same linked copy supplies the native
VPN clients and the dedicated React Native broker module; no additional Go
runtime or HTTP dependency is distributed by this migration.

### OpenRung wsscore — GPL-3.0-or-later

- **Component:** \`github.com/openrung/openrung/wsscore\` at the exact version
  pinned in \`android/punchbridge/go.mod\` (linked into both Libbox artifacts).
- **License:** GNU General Public License v3.0 or later.
- **Upstream/source:** https://github.com/openrung/openrung/tree/main/wsscore

This is first-party shared transport code rather than a third-party project,
but it is called out because its tagged source and transitive dependencies are
separate native release inputs. The complete GPL-3.0 text is bundled as
\`LICENSE\`.

### OpenRung connectcore — GPL-3.0-or-later

- **Component:** \`github.com/openrung/openrung/connectcore\` at the exact
  version pinned in \`android/punchbridge/go.mod\` (linked into both Libbox
  artifacts).
- **License:** GNU General Public License v3.0 or later.
- **Upstream/source:** https://github.com/openrung/openrung/tree/main/connectcore

This is first-party shared client-policy code (the failure classifier every
OpenRung client runs) rather than a third-party project, but its tagged source
is a separate native release input. The complete GPL-3.0 text is bundled as
\`LICENSE\`.

### OpenRung punchcore — GPL-3.0-or-later

- **Component:** \`github.com/openrung/openrung/punchcore\` at the exact version
  pinned in \`android/punchbridge/go.mod\` (linked into both Libbox artifacts).
- **License:** GNU General Public License v3.0 or later.
- **Upstream/source:** https://github.com/openrung/openrung/tree/main/punchcore

This is first-party shared NAT-punch session code rather than a third-party
project, but its tagged source is a separate native release input. The complete
GPL-3.0 text is bundled as \`LICENSE\`.

#### sing-box transitive components (compiled into the apps)

The \`libbox\` build statically links additional libraries that are therefore
distributed inside the apps. The build scripts trim sing-box's build tags to
disable the Tailscale and WireGuard protocols and the naive outbound that
OpenRung never configures, and swap sing-box's Tailscale-backed native-shell
helper for a stub so the \`tailscale\`/\`wireguard-go\` closure is not compiled
into release builds (see \`RELEASE.md\` §2). Those modules remain in the module
dependency graph, so their notices are retained below out of caution; retained
\`with_quic\` code links the naive inbound/QUIC implementation. The notices below
therefore reflect the dependencies in the exact trimmed build (\`go-licenses\`
against it); the notable ones include:

- \`gvisor.dev/gvisor\` — Apache-2.0 (ships a NOTICE file that must be reproduced)
- \`github.com/sagernet/quic-go\` (SagerNet's sing-box fork of quic-go) — MIT
- \`github.com/sagernet/tailscale\` (SagerNet's Tailscale fork) — BSD-3-Clause,
  Copyright (c) 2020 Tailscale Inc & AUTHORS
- \`github.com/sagernet/wireguard-go\` — MIT
- \`github.com/refraction-networking/utls\` — BSD-3-Clause
- \`github.com/gorilla/websocket\` — BSD-2-Clause, Copyright (c) 2013 The
  Gorilla WebSocket Authors
- \`github.com/hashicorp/yamux\` v0.1.2 — MPL-2.0, Copyright (c) 2014
  HashiCorp, Inc. ([upstream](https://github.com/hashicorp/yamux/tree/v0.1.2);
  [MPL-2.0 license text](https://github.com/hashicorp/yamux/blob/v0.1.2/LICENSE),
  also published by the
  [Mozilla Foundation](https://www.mozilla.org/MPL/2.0/))
- \`github.com/sagernet/sing\`, \`sing-quic\`, \`sing-shadowsocks*\`, and related
  \`sagernet/*\` modules — GPL-3.0 / mixed (reinforces the GPL-3.0 result above)
- Go standard library / runtime — BSD-3-Clause, Copyright (c) The Go Authors
  (source: https://github.com/golang/go)

---

## 2. React Native layer (MIT) — bundled in both apps

The JavaScript bundle and the native modules of these packages are distributed
inside both apps. All are MIT-licensed; the MIT text is reproduced in
Appendix A.

### React Native

- **Component:** \`react-native\` 0.86.0 (framework, Hermes JS engine, and the
  \`react\` 19.2.3 runtime it depends on).
- **License:** MIT — Copyright (c) Meta Platforms, Inc. and affiliates.
- **Upstream:** https://github.com/facebook/react-native
- Note: React Native bundles further native third-party code (Hermes, fbjni,
  folly, glog and friends — MIT / Apache-2.0 / BSD; on Android also OkHttp /
  okio (Apache-2.0) and Fresco (MIT)). Their notices are carried in the
  react-native package and should be reproduced for store releases.

### @maplibre/maplibre-react-native

- **Component:** \`@maplibre/maplibre-react-native\` 11.5.1 (React Native
  bindings for MapLibre Native; renders the exit-node map).
- **License:** MIT — Copyright (c) 2022 MapLibre contributors,
  Copyright (c) 2015-2020 Mapbox.
- **Upstream:** https://github.com/maplibre/maplibre-react-native

### @react-native-async-storage/async-storage

- **Component:** \`@react-native-async-storage/async-storage\` 3.1.1 (persists
  the language selection).
- **License:** MIT.
- **Upstream:** https://github.com/react-native-async-storage/async-storage

### @noble/ed25519 and @noble/hashes

- **Components:** \`@noble/ed25519\` 2.3.0 and \`@noble/hashes\` 2.2.0.
- **Purpose:** Ed25519 verification over the exact update-manifest payload
  bytes, with the pure-JavaScript SHA-512 implementation required by Hermes.
  These remain in the JavaScript bundle because manifest verification is still
  TypeScript-owned after broker transport moved to native \`brokerapi\`.
- **License:** MIT — Copyright (c) 2019 Paul Miller (\`@noble/ed25519\`);
  Copyright (c) 2022 Paul Miller (\`@noble/hashes\`).
- **Upstream:** https://github.com/paulmillr/noble-ed25519 and
  https://github.com/paulmillr/noble-hashes

### react-native-bottom-tabs

- **Component:** \`react-native-bottom-tabs\` 1.3.1 (native bottom tab bar for
  the Home / Settings / About navigation; ships a native module in both apps).
- **License:** MIT — Copyright (c) 2024 Callstack.
- **Upstream:** https://github.com/callstack/react-native-bottom-tabs

### react-native-safe-area-context

- **Component:** \`react-native-safe-area-context\` 5.x.
- **License:** MIT — Copyright (c) 2019 Th3rd Wave.
- **Upstream:** https://github.com/AppAndFlow/react-native-safe-area-context

### @hot-updater/react-native

- **Component:** \`@hot-updater/react-native\` 1.2.9 (over-the-air updates of
  the JavaScript bundle; ships a native module in both apps — \`HotUpdater\` pod
  on iOS, \`com.hotupdater\` on Android), with the JavaScript packages it depends
  on: \`@hot-updater/protocol\`, \`@hot-updater/plugin-insights\`,
  \`@hot-updater/plugin-remote-config\` and \`use-sync-external-store\`.
- **License:** MIT (\`use-sync-external-store\`: MIT — Copyright (c) Meta
  Platforms, Inc. and affiliates).
- **Upstream:** https://github.com/gronxb/hot-updater
- Note: the Android module carries a copy of the Brotli decoder (MIT —
  Copyright (c) 2009, 2010, 2013-2016 by the Brotli Authors) and links
  \`org.apache.commons:commons-compress\` and OkHttp (Apache-2.0, section 4).

### react-native-svg

- **Component:** \`react-native-svg\` 15.x (SVG rendering for the tab-bar and
  connect-button icons and the home-screen map edge vignette; ships a native
  module in both apps — \`RNSVG\` pod on iOS, \`com.horcrux.svg\` on Android).
- **License:** MIT — Copyright (c) 2015 Software Mansion.
- **Upstream:** https://github.com/software-mansion/react-native-svg

---

## 3. MapLibre Native SDKs (BSD-2-Clause)

\`@maplibre/maplibre-react-native\` embeds the MapLibre Native map renderer in
each app:

- **Android:** \`org.maplibre.gl:android-sdk\` (MapLibre Native) — Copyright (c)
  MapLibre contributors (2021), MapTiler.com (2018-2021), Mapbox (2014-2020).
  License: BSD-2-Clause.
- **iOS:** \`MapLibre\` (MapLibre Native for iOS, via CocoaPods) — same
  copyright holders and license.

The SDK also aggregates further third-party notices in its \`LICENSE.md\`
(https://github.com/maplibre/maplibre-native/blob/main/LICENSE.md), which
should be reproduced in the in-app notices.

OpenRung is not affiliated with or endorsed by the MapLibre project; the name
is used descriptively.

---

## 4. Apache-2.0 (reproduce each component's NOTICE file, not just the license)

Bundled in the Android APK:

- \`org.jetbrains.kotlin:kotlin-stdlib\` (Apache-2.0; also bundles Boost-1.0 and
  fdlibm/SUN-licensed math portions that must be acknowledged)
- \`org.jetbrains.kotlinx:kotlinx-coroutines-android\` 1.9.0
- \`org.jetbrains.kotlinx:kotlinx-serialization-json\` 1.7.3
- \`org.apache.commons:commons-compress\` 1.27.1 (pulled in by
  \`@hot-updater/react-native\`)
- \`androidx.*\` libraries pulled in by React Native and the native modules
  (appcompat, core-ktx, and transitive AndroidX artifacts)

> Full Apache-2.0 text: https://www.apache.org/licenses/LICENSE-2.0

---

## 5. Bundled split-tunneling rule-set data (\`rulesets/dist\`)

The split-tunneling country presets bundle four compiled sing-box rule-set
binaries in both apps (Android APK assets \`rulesets/<name>.srs\`, iOS
PacketTunnel bundle resources). They are routing data, not linked code. Exact
source commits, fetch dates, and SHA-256 hashes are pinned in
\`rulesets/README.md\`.

### Iran-sing-box-rules (Chocolate4U) — GPL-3.0

- **Component:** \`geosite-ir.srs\`, \`geoip-ir.srs\` (compiled rule sets for the
  "Iranian sites & apps" preset).
- **License:** GNU General Public License v3.0 (**GPL-3.0**; the full GPL-3.0
  text is bundled in this repository as \`LICENSE\`).
- **Upstream:** https://github.com/Chocolate4U/Iran-sing-box-rules

### sing-geosite data — v2fly/domain-list-community (MIT)

- **Component:** \`geosite-cn.srs\` (compiled rule set for the "Chinese sites &
  apps" preset), built by SagerNet/sing-geosite from the
  \`v2fly/domain-list-community\` dataset.
- **License:** MIT (the domain-list-community data license; the MIT text is
  reproduced in Appendix A).
- **Upstream:** https://github.com/SagerNet/sing-geosite,
  https://github.com/v2fly/domain-list-community

### sing-geoip — MaxMind GeoLite2 data

- **Component:** \`geoip-cn.srs\` (compiled rule set for the "Chinese sites &
  apps" preset), built by SagerNet/sing-geoip from MaxMind GeoLite2 country
  data.
- **Attribution (required, must be preserved):** This product includes
  GeoLite2 data created by MaxMind, available from https://www.maxmind.com
- **Upstream:** https://github.com/SagerNet/sing-geoip

---

## 6. Components that are NOT distributed (no obligation)

Listed so they are deliberately **excluded** from the shipped notices: dev and
test dependencies (Jest, ESLint, Prettier, Babel toolchain, TypeScript,
\`react-test-renderer\`, \`@react-native-community/cli\`), build tools
(\`sagernet/gomobile\`/\`gobind\`, Gradle, xcodegen, CocoaPods), and Metro (dev
server only; its runtime output is covered by the react-native license). The
MapLibre **demo tiles and glyph fonts** at \`demotiles.maplibre.org\` are fetched
at runtime and not bundled, so no redistribution obligation attaches (but that
demo endpoint is not intended for production traffic — move to a
self-hosted/licensed source before scaling).

---

## Corresponding source (GPL-3.0 §6)

The complete corresponding source for any distributed OpenRung mobile app
binary — this repository's source, the pinned sing-box revision, OpenRung's
sing-box patches, and the build scripts — is available from the app's source repository:
**https://github.com/openrung/openrung-mobile-app**.

The apps statically link a specific sing-box commit. That commit is pinned in
this repository at \`SINGBOX_VERSION\`, and both build scripts modify it only
by applying the patches in \`scripts/singbox-patches/\` (via
\`scripts/patch-singbox-source.sh\`) and the build-tag trim and native-shell stub swap in
\`RELEASE.md\` §2. Android's same-runtime AAR also includes
the first-party native bindings under \`android/punchbridge\` and the shared
OpenRung broker, connect-policy, punch, and WSS modules, consumed as
\`github.com/openrung/openrung/brokerapi\`,
\`github.com/openrung/openrung/connectcore\`,
\`github.com/openrung/openrung/punchcore\`, and
\`github.com/openrung/openrung/wsscore\` at the versions pinned in
\`android/punchbridge/go.mod\`. The Apple framework includes the broker,
classifier, punch, and WSS bindings with the same brokerapi, connectcore,
punchcore, and wsscore pins. All
four modules are
first-party GPL-3.0-or-later code; their complete tagged source is available
from **https://github.com/openrung/openrung**, which this offer also covers. The
build paths
(\`android/build-libbox-release.sh\` and \`ios/build-libbox-release.sh\`) and the
per-release procedure in \`RELEASE.md\` make both artifacts reproducible.
Record and verify the sing-box, brokerapi, connectcore, punchcore, and wsscore
pins against
every shipped binary. OpenRung will provide the corresponding source for at
least three (3) years on request.

---

## Appendix A — License texts

### Mozilla Public License 2.0 (yamux)

The following text is reproduced verbatim from the pinned
\`github.com/hashicorp/yamux\` v0.1.2 \`LICENSE\` file:

\`\`\`text
${YAMUX_MPL_2_0_TEXT}\`\`\`

### The MIT License (MIT)

\`\`\`
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
\`\`\`

### BSD 3-Clause License

\`\`\`
Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.
3. Neither the name of the copyright holder nor the names of its contributors
   may be used to endorse or promote products derived from this software
   without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES ARE DISCLAIMED. IN NO EVENT SHALL THE
COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, ... (full
disclaimer as in the standard BSD-3-Clause text).
\`\`\`

### BSD 2-Clause License

\`\`\`
Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED ... "AS IS" ... (full standard BSD-2-Clause disclaimer).
\`\`\`

Full texts for Apache-2.0 and yamux's MPL-2.0 are referenced by URL above;
GPL-3.0 is bundled as \`LICENSE\` in this repository.
`;
