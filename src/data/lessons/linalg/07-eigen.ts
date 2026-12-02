import { defineLesson, r } from '../define.ts';
import { extra } from './07-eigen.extra.ts';
import { practice } from './07-eigen.practice.ts';

export default defineLesson({
  id: 'la-07',
  moduleId: 'linalg',
  title: 'Eigenvalues and eigenvectors',
  blurb: 'Directions a matrix only stretches',
  minutes: 8,
  deeper: [
    { title: 'Eigenvectors and eigenvalues', url: 'https://www.3blue1brown.com/lessons/eigenvalues', source: '3Blue1Brown · animated video lesson' },
    { title: 'Diagonalization and powers of A', url: 'https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/pages/least-squares-determinants-and-eigenvalues/diagonalization-and-powers-of-a/', source: 'MIT OpenCourseWare 18.06SC (Gilbert Strang) · lecture video, notes and problems' },
  ],
  lecture: [
    {
      title: 'Directions that survive',
      covers: ['2', 'x2', 'x3'],
      blocks: [
        {
          kind: 'text',
          text: r`Most vectors change direction when a matrix acts on them. A few special ones do not: they are only stretched, shrunk or flipped. These directions are the skeleton of the matrix.`,
        },
        {
          kind: 'box',
          variant: 'definition',
          title: 'Eigenvector and eigenvalue',
          text: r`A non-zero vector $\mathbf{v}$ is an <i>eigenvector</i> of the square matrix $A$ if

$A\mathbf{v} = \lambda\mathbf{v}$ for some number $\lambda$.

The number $\lambda$ is the corresponding <i>eigenvalue</i>: the stretching factor along that direction.`,
        },
        { kind: 'sandbox', type: 'linearMap', preset: 'eigen', caption: r`It starts at $A = \begin{pmatrix} 2 & 1 \\ 1 & 2 \end{pmatrix}$: the line through $(1, 1)$ stays put and is stretched by $\lambda = 3$, the line through $(1, -1)$ keeps $\lambda = 1$. Every other direction is turned.` },
        {
          kind: 'text',
          text: r`Any non-zero multiple of an eigenvector is again an eigenvector with the same $\lambda$ — it is really a <i>direction</i> that matters. The zero vector is excluded because $A\mathbf{0} = \lambda\mathbf{0}$ for every $\lambda$.`,
        },
        {
          kind: 'quiz',
          id: 'la-07-q1',
          prompt: r`$A = \begin{pmatrix} 3 & 1 \\ 0 & 2 \end{pmatrix}$. Is $(1, 0)$ an eigenvector, and with which eigenvalue?`,
          options: [
            { id: 'a', label: r`Yes, $\lambda = 3$`, value: 3 },
            { id: 'b', label: r`Yes, $\lambda = 2$`, value: 2, trapExplanation: r`$A(1, 0)$ is the first column, $(3, 0) = 3 \cdot (1, 0)$.` },
            { id: 'c', label: 'No', value: -99, trapExplanation: r`$A(1, 0) = (3, 0)$ stays on the same line as $(1, 0)$, so it is an eigenvector.` },
          ],
          correctOptionId: 'a',
          explanation: r`$A(1, 0) = (3, 0) = 3 \cdot (1, 0)$: the direction survives and is stretched by 3.`,
        },
      ],
    },
    {
      title: 'Finding eigenvalues',
      covers: ['1', '3', 'x1', 'x4', 'x5'],
      blocks: [
        {
          kind: 'text',
          text: r`Rewrite $A\mathbf{v} = \lambda\mathbf{v}$ as $(A - \lambda I)\mathbf{v} = \mathbf{0}$. A <i>non-zero</i> solution exists only if $A - \lambda I$ squashes space, i.e. if its determinant is zero. This gives the <i>characteristic equation</i>:`,
        },
        { kind: 'formula', tex: r`\det(A - \lambda I) = 0` },
        {
          kind: 'text',
          text: r`For a $2\times2$ matrix it is a quadratic that only needs the trace $\operatorname{tr}A = a + d$ and the determinant:`,
        },
        { kind: 'formula', tex: r`\lambda^2 - (\operatorname{tr}A)\,\lambda + \det A = 0` },
        {
          kind: 'example',
          title: 'A 2×2 matrix',
          prompt: r`Find the eigenvalues of $A = \begin{pmatrix} 4 & 1 \\ 2 & 3 \end{pmatrix}$.`,
          steps: [
            r`$\operatorname{tr}A = 4 + 3 = 7$ and $\det A = 12 - 2 = 10$.`,
            r`Characteristic equation: $\lambda^2 - 7\lambda + 10 = 0$.`,
            r`$(\lambda - 2)(\lambda - 5) = 0$, so $\lambda_1 = 2$, $\lambda_2 = 5$. Check: $2 + 5 = 7 = \operatorname{tr}A$ and $2\cdot5 = 10 = \det A$. ✓`,
          ],
        },
        {
          kind: 'box',
          variant: 'tip',
          title: 'Triangular matrices',
          text: r`For a triangular (or diagonal) matrix the eigenvalues are simply the diagonal entries — the determinant of $A - \lambda I$ is the product of $(a_{ii} - \lambda)$. For any other matrix the diagonal tells you nothing directly.`,
        },
        {
          kind: 'quiz',
          id: 'la-07-q2',
          prompt: r`What are the eigenvalues of $\begin{pmatrix} 1 & 2 \\ 2 & 1 \end{pmatrix}$?`,
          options: [
            { id: 'a', label: r`$-1$ and $3$`, value: [-1, 3] },
            { id: 'b', label: r`$1$ and $1$`, value: [1, 1], trapExplanation: r`The diagonal gives the eigenvalues only for triangular matrices.` },
            { id: 'c', label: r`$1$ and $3$`, value: [1, 3], trapExplanation: r`The product of the eigenvalues must equal $\det A = 1 - 4 = -3$.` },
          ],
          correctOptionId: 'a',
          explanation: r`$(1 - \lambda)^2 - 4 = 0$ gives $1 - \lambda = \pm 2$, so $\lambda = -1$ or $3$. Check: sum 2 = trace, product $-3$ = det.`,
        },
      ],
    },
    {
      title: 'Finding eigenvectors',
      covers: ['4'],
      blocks: [
        {
          kind: 'text',
          text: r`For each eigenvalue, solve the homogeneous system $(A - \lambda I)\mathbf{v} = \mathbf{0}$. It always has free variables (that is how $\lambda$ was chosen), and the solutions are the eigenvectors.`,
        },
        {
          kind: 'example',
          title: 'Eigenvector for λ = 5',
          prompt: r`Continue with $A = \begin{pmatrix} 4 & 1 \\ 2 & 3 \end{pmatrix}$ and $\lambda = 5$.`,
          steps: [
            r`$A - 5I = \begin{pmatrix} -1 & 1 \\ 2 & -2 \end{pmatrix}$. The second row is $-2$ times the first, as expected.`,
            r`The first row says $-x + y = 0$, so $y = x$.`,
            r`Eigenvectors: all multiples of $(1, 1)$. Check: $A(1, 1) = (5, 5) = 5(1, 1)$. ✓`,
          ],
        },
        {
          kind: 'quiz',
          id: 'la-07-q3',
          prompt: r`Which vector is an eigenvector of the same $A$ for $\lambda = 2$?`,
          options: [
            { id: 'a', label: r`$(1, -2)$` },
            { id: 'b', label: r`$(1, 1)$`, trapExplanation: r`$A(1, 1) = (5, 5)$: this is the eigenvector for $\lambda = 5$.` },
            { id: 'c', label: r`$(2, 1)$`, trapExplanation: r`$A(2, 1) = (9, 7)$ is not a multiple of $(2, 1)$.` },
          ],
          correctOptionId: 'a',
          explanation: r`$A - 2I = \begin{pmatrix} 2 & 1 \\ 2 & 1 \end{pmatrix}$, so $2x + y = 0$: $\mathbf{v} = (1, -2)$. Check: $A(1, -2) = (2, -4) = 2(1, -2)$.`,
        },
      ],
    },
    {
      title: 'Why they matter',
      covers: ['5', '6', 'x6'],
      blocks: [
        {
          kind: 'box',
          variant: 'theorem',
          title: 'Trace and determinant',
          text: r`For an $n\times n$ matrix with eigenvalues $\lambda_1, \dots, \lambda_n$ (counted with multiplicity, complex ones included):

$\lambda_1 + \dots + \lambda_n = \operatorname{tr}A$ and $\lambda_1\cdots\lambda_n = \det A$.`,
        },
        {
          kind: 'text',
          text: r`If $A$ has $n$ independent eigenvectors, use them as a basis. In that basis $A$ just stretches each axis: $A = PDP^{-1}$, where the columns of $P$ are eigenvectors and $D$ is diagonal with the eigenvalues. Then powers are easy:`,
        },
        { kind: 'formula', tex: r`A^{k} = P\,D^{k}P^{-1}, \qquad D^{k} = \operatorname{diag}(\lambda_1^{k}, \dots, \lambda_n^{k})` },
        {
          kind: 'text',
          text: r`Also, $A^{-1}$ has eigenvalues $1/\lambda_i$ and $A^k$ has $\lambda_i^k$, with the same eigenvectors. Eigenvalues are behind principal component analysis (PCA), Google's PageRank, the long-run behaviour of Markov chains and the stability of dynamical systems.`,
        },
        {
          kind: 'box',
          variant: 'pitfall',
          title: 'Not every matrix has real eigenvalues',
          text: r`A rotation by $90^\circ$ turns every direction, so it has no real eigenvector. Its characteristic equation $\lambda^2 + 1 = 0$ has only complex roots.`,
        },
        {
          kind: 'example',
          title: 'Powers through diagonalisation',
          prompt: r`Compute $A^3$ for $A = \begin{pmatrix} 2 & 1 \\ 0 & 3 \end{pmatrix}$ using $A = PDP^{-1}$.`,
          steps: [
            r`$A$ is triangular, so its eigenvalues are 2 and 3. For $\lambda = 2$: $(A - 2I)\mathbf{v} = \mathbf{0}$ gives $v_2 = 0$, so $\mathbf{v} = (1, 0)$. For $\lambda = 3$: $-v_1 + v_2 = 0$, so $\mathbf{v} = (1, 1)$.`,
            r`$P = \begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix}$ (eigenvectors as columns), $D = \operatorname{diag}(2, 3)$, $P^{-1} = \begin{pmatrix} 1 & -1 \\ 0 & 1 \end{pmatrix}$.`,
            r`$A^3 = PD^3P^{-1} = \begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix}\begin{pmatrix} 8 & 0 \\ 0 & 27 \end{pmatrix}\begin{pmatrix} 1 & -1 \\ 0 & 1 \end{pmatrix} = \begin{pmatrix} 8 & 27 \\ 0 & 27 \end{pmatrix}\begin{pmatrix} 1 & -1 \\ 0 & 1 \end{pmatrix}$.`,
            r`$A^3 = \begin{pmatrix} 8 & 19 \\ 0 & 27 \end{pmatrix}$. Check: $A^2 = \begin{pmatrix} 4 & 5 \\ 0 & 9 \end{pmatrix}$, and $A^2A$ has top-right entry $4\cdot1 + 5\cdot3 = 19$. ✓`,
          ],
        },
        {
          kind: 'example',
          title: 'A determinant from eigenvalues',
          prompt: r`A $2\times2$ matrix $A$ has eigenvalues 2 and 5. Find $\det A$, $\det(A^{-1})$ and $\det(3A^{-1})$.`,
          steps: [
            r`$\det A = 2\cdot 5 = 10$, the product of the eigenvalues.`,
            r`$A^{-1}$ has eigenvalues $\frac12$ and $\frac15$, so $\det(A^{-1}) = \frac1{10}$.`,
            r`$3A^{-1}$ multiplies both rows of a $2\times2$ matrix by 3: $\det(3A^{-1}) = 3^2\cdot\frac1{10} = \frac9{10}$. For an $n\times n$ matrix the factor is $3^n$.`,
          ],
        },
      ],
    },
    {
      title: 'Summary',
      blocks: [
        {
          kind: 'text',
          text: r`• $A\mathbf{v} = \lambda\mathbf{v}$, $\mathbf{v} \ne \mathbf{0}$: $\mathbf{v}$ keeps its direction, $\lambda$ is the stretch.

• Eigenvalues: $\det(A - \lambda I) = 0$; for $2\times2$, $\lambda^2 - (\operatorname{tr}A)\lambda + \det A = 0$.

• Eigenvectors: solve $(A - \lambda I)\mathbf{v} = \mathbf{0}$.

• Sum of eigenvalues = trace, product = determinant; triangular ⇒ read them off the diagonal.

• $A = PDP^{-1}$ makes powers easy: $A^k = PD^kP^{-1}$.`,
        },
      ],
    },
  ],
  extra,
  questions: practice,
});
